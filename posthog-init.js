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
    });
  };

  initializePostHog().catch(reportConfigurationError);
})();
