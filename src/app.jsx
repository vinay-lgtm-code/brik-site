// App shell

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "heroVariant": "empower"
}/*EDITMODE-END*/;

const App = () => {
  const [active, setActive] = React.useState('home');
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const onNav = (id) => {
    setActive(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView ? el.scrollIntoView({behavior:'smooth', block:'start'}) : window.scrollTo({top: el.offsetTop-72, behavior:'smooth'});
  };

  // Track active section as user scrolls
  React.useEffect(() => {
    const navIds = ['home','how','industries','compliance','audit','contact'];
    const onScroll = () => {
      const doc = document.documentElement;
      // The last section may be too short to reach the header line
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        setActive('contact');
        return;
      }
      let cur = null;
      for (const el of document.querySelectorAll('main > section')) {
        if (el.getBoundingClientRect().top <= 120) cur = el.id;
      }
      setActive(navIds.includes(cur) ? cur : null);
    };
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <>
      <Header activeSection={active} onNav={onNav}/>
      <main>
        <Hero onNav={onNav} variantKey={tweaks.heroVariant}/>
        <Problem/>
        <ProcessRedesign onNav={onNav}/>
        <HowItWorks/>
        <Industries/>
        <About/>
        <Compliance/>
        <Faqs onNav={onNav}/>
        <AuditForm/>
        <Contact/>
      </main>
      <Footer onNav={onNav}/>

      <TweaksPanel title="Tweaks">
        <TweakSection title="Hero copy" subtitle="Three alternate hero openings.">
          <TweakRadio
            label="Variant"
            value={tweaks.heroVariant}
            onChange={(v)=>setTweak('heroVariant', v)}
            options={[
              { value: 'empower', label: 'Best day' },
              { value: 'partner', label: 'Alongside' },
              { value: 'unlock',  label: 'Unlock hours' },
            ]}
          />
          <div className="text-xs leading-relaxed opacity-70 mt-2">
            <div><b>Best day</b> leads with the hours your team gets back.</div>
            <div className="mt-1"><b>Alongside</b> presents AI as working with your team.</div>
            <div className="mt-1"><b>Unlock hours</b> leads with the hours your business already loses.</div>
          </div>
        </TweakSection>
      </TweaksPanel>
    </>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App/>);
