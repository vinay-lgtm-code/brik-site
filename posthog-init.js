(() => {
  const isDevelopment = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const debugEnabled = new URLSearchParams(window.location.search).get('__posthog_debug') === 'true';

  const reportConfigurationError = (error) => {
    if (isDevelopment || debugEnabled) {
      window.setTimeout(() => {
        throw error;
      }, 0);
    }
  };

  const missingVariableError = (variable) => new Error(
    `${variable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variable} is configured`
  );

  const initializePostHog = async () => {
    let response;

    try {
      response = await fetch('/api/posthog-config', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
    } catch (error) {
      reportConfigurationError(error);
      return;
    }

    const config = await response.json().catch(() => ({}));

    if (!response.ok) {
      const missingVariables = Array.isArray(config.missingVariables) ? config.missingVariables : [];
      reportConfigurationError(
        missingVariables.length
          ? missingVariableError(missingVariables[0])
          : new Error('PostHog configuration could not be loaded.')
      );
      return;
    }

    const { projectToken, apiHost } = config;
    if (!projectToken) {
      reportConfigurationError(missingVariableError('POSTHOG_PROJECT_TOKEN'));
      return;
    }
    if (!apiHost) {
      reportConfigurationError(missingVariableError('POSTHOG_API_HOST'));
      return;
    }

    let parsedHost;
    try {
      parsedHost = new URL(apiHost);
    } catch {
      reportConfigurationError(missingVariableError('POSTHOG_API_HOST'));
      return;
    }
    if (parsedHost.protocol !== 'https:' || !['us.i.posthog.com', 'eu.i.posthog.com'].includes(parsedHost.hostname)) {
      reportConfigurationError(missingVariableError('POSTHOG_API_HOST'));
      return;
    }

    !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

    window.posthog.init(projectToken, {
      api_host: apiHost,
      defaults: '2026-08-30',
      mask_all_text: true,
      mask_all_element_attributes: true,
      loaded: (posthog) => {
        // A visitor who declined earlier and has now accepted must be opted back in.
        if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
      },
    });
  };

  // ---------- Where analytics may run ----------
  // Only the live sites send data. Previews (v0, Vercel, Cloudflare Pages),
  // localhost and any other host still show the banner, so the consent flow
  // can be tested, but never load a tracker.
  const host = window.location.hostname;
  const ANALYTICS_HOSTS = new Set(['brik.ai', 'www.brik.ai', 'getlegaci.com', 'www.getlegaci.com']);
  const CLARITY_HOSTS = new Set(['brik.ai', 'www.brik.ai']);
  const CLARITY_PROJECT_ID = 'zpz6fcgj6o';
  const analyticsAllowed = ANALYTICS_HOSTS.has(host);

  // ---------- Microsoft Clarity (brik.ai only) ----------
  // Uses the official @microsoft/clarity package, copied into /vendor/clarity
  // by `pnpm vendor:clarity` because this site has no bundler.
  let clarity = null; // Promise of the package's default export
  let clarityStarted = false;
  let clarityWanted = false; // latest consent choice, applied once loaded

  const loadClarity = () => {
    clarity ||= import('/vendor/clarity/index.js').then((module) => module.default);
    return clarity;
  };

  const consentOptions = (granted) => ({
    ad_Storage: 'denied',
    analytics_Storage: granted ? 'granted' : 'denied',
  });

  const startClarity = () => {
    if (!CLARITY_HOSTS.has(host)) return;
    clarityWanted = true;
    loadClarity().then((Clarity) => {
      if (!clarityWanted) return; // declined while the package was loading
      if (!clarityStarted) {
        clarityStarted = true;
        Clarity.init(CLARITY_PROJECT_ID);
      } else {
        // Accepted again after declining on this same page. The package has
        // no wrapper for start/stop, so call the Clarity API directly.
        window.clarity('start');
      }
      Clarity.consentV2(consentOptions(true));
    }).catch(reportConfigurationError);
  };

  const stopClarity = () => {
    clarityWanted = false;
    if (!clarityStarted) return;
    loadClarity().then((Clarity) => {
      // Denied consent only switches Clarity to cookieless mode and clears its
      // cookies; 'stop' is what actually ends recording and data collection.
      Clarity.consentV2(consentOptions(false));
      window.clarity('stop');
    }).catch(reportConfigurationError);
  };

  // ---------- Consent ----------
  // Analytics only load after the visitor accepts. The choice is stored locally,
  // and window.brikConsent.open() reopens the banner so it can be changed.
  const CONSENT_KEY = 'brik-analytics-consent';
  const BANNER_ID = 'brik-consent-banner';
  let posthogStarted = false;

  const readConsent = () => {
    try {
      return window.localStorage.getItem(CONSENT_KEY);
    } catch {
      return null;
    }
  };

  const writeConsent = (value) => {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // Storage blocked: the choice applies to this page view only.
    }
  };

  const startPostHog = () => {
    if (posthogStarted) {
      // Accepted again after declining on this same page.
      if (window.posthog?.__loaded && window.posthog.has_opted_out_capturing()) {
        window.posthog.opt_in_capturing();
        window.posthog.startSessionRecording();
      }
      return;
    }
    posthogStarted = true;
    initializePostHog().catch(reportConfigurationError);
  };

  const stopPostHog = () => {
    if (!posthogStarted || !window.posthog) return;
    window.posthog.stopSessionRecording();
    window.posthog.opt_out_capturing();
  };

  const startAnalytics = () => {
    if (!analyticsAllowed) {
      if (isDevelopment || debugEnabled) console.info(`[brik] Analytics consent recorded; trackers are disabled on ${host}.`);
      return;
    }
    startPostHog();
    startClarity();
  };

  const stopAnalytics = () => {
    stopPostHog();
    stopClarity();
  };

  const closeBanner = () => {
    document.getElementById(BANNER_ID)?.remove();
  };

  const choose = (value) => {
    writeConsent(value);
    closeBanner();
    if (value === 'granted') startAnalytics();
    else stopAnalytics();
  };

  const buttonStyle = (primary) => [
    'font: 600 14px/1 Inter, system-ui, sans-serif',
    'padding: 11px 18px',
    'border-radius: 10px',
    'cursor: pointer',
    'min-width: 104px',
    primary
      ? 'background: #06D6A0; color: #0D1B2A; border: 1px solid #06D6A0'
      : 'background: transparent; color: #fff; border: 1px solid rgba(255,255,255,0.45)',
  ].join(';');

  const showBanner = () => {
    if (document.getElementById(BANNER_ID)) return;

    const banner = document.createElement('div');
    banner.id = BANNER_ID;
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Analytics consent');
    banner.style.cssText = [
      'position: fixed',
      'left: 0',
      'right: 0',
      'bottom: 0',
      'z-index: 2147483000',
      'background: #0D1B2A',
      'color: #fff',
      'border-top: 1px solid rgba(255,255,255,0.12)',
      'box-shadow: 0 -8px 24px rgba(13,27,42,0.25)',
    ].join(';');

    banner.innerHTML = `
      <div style="max-width: 80rem; margin: 0 auto; padding: 16px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px;">
        <p style="margin: 0; font: 400 14px/1.5 Inter, system-ui, sans-serif; color: rgba(255,255,255,0.85); flex: 1 1 320px;">
          We use analytics and session replay to improve this site. They only run if you accept.
          <a href="/privacy.html#cookies" style="color: #fff; text-decoration: underline; text-underline-offset: 3px;">Privacy policy</a>
        </p>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" data-consent="denied" style="${buttonStyle(false)}">Decline</button>
          <button type="button" data-consent="granted" style="${buttonStyle(true)}">Accept</button>
        </div>
      </div>`;

    banner.addEventListener('click', (event) => {
      const value = event.target.closest('[data-consent]')?.dataset.consent;
      if (value) choose(value);
    });

    document.body.appendChild(banner);
  };

  window.brikConsent = { open: showBanner, get: readConsent };

  const savedConsent = readConsent();
  if (savedConsent === 'granted') startAnalytics();
  else if (savedConsent !== 'denied') showBanner();
})();
