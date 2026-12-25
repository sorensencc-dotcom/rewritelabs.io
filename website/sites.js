(function(){
const h=React.createElement;

function goWaitlist(){
  var el=document.getElementById("waitlist");
  if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
}

function SitesHero(){
  const services=['Commercial Cleaning','Property Maintenance','Painting','Power Washing'];
  return h("section",{className:"hero","aria-labelledby":"sites-title"},
    h("div",{className:"container hero__grid"},
      h("div",{className:"hero__text"},
        h("h1",{id:"sites-title"},"Fast, modern websites for local businesses."),
        h("p",{className:"lead hero__lead"},"Built to turn visitors into phone calls and quote requests. Mobile-first, zero ad trackers, and handled end to end."),
        h("div",{className:"hero__actions"},
          h("button",{type:"button",className:"btn btn--primary",onClick:goWaitlist},"Request a free preview"),
          h("a",{href:"/case-study",className:"btn btn--quiet"},"See the Bay State case study"))),
      h("figure",{className:"site-preview","aria-labelledby":"sites-preview-title"},
        h("div",{className:"site-preview__chrome"},
          h("div",{className:"site-preview__dots","aria-hidden":"true"},
            h("span",null),h("span",null),h("span",null)),
          h("span",{className:"site-preview__url measured"},"baystatecleaningandpainting.com")),
        h("div",{className:"site-preview__viewport"},
          h("div",{className:"bs-real__hero bs-real__hero--compact"},
            h("img",{className:"bs-real__img",src:"/img/baystate-hero-960.webp",srcSet:"/img/baystate-hero-960.webp 960w, /img/baystate-hero-1344.webp 1344w",sizes:"(max-width: 60rem) 100vw, 660px",alt:"Red brick commercial building in Watertown with freshly painted white trim"}),
            h("div",{className:"bs-real__scrim","aria-hidden":"true"}),
            h("div",{className:"bs-real__nav"},
              h("span",{className:"bs-real__brand"},"Bay State Cleaning & Painting"),
              h("div",{className:"bs-real__links"},h("span",null,"Services"),h("span",null,"About"),h("span",{className:"bs-real__tel"},"617-212-5562"))),
            h("div",{className:"bs-real__content"},
              h("div",{className:"bs-real__h1"},"Commercial care for Route 128 properties."),
              h("div",{className:"bs-real__sub"},"Insured, owner-operated by Richard Howard for 25 years."),
              h("div",{className:"bs-real__cta"},"Call 617-212-5562"))),
          h("ul",{className:"site-preview__services","aria-label":"Featured services"},
            services.map(s=>h("li",{key:s},s))),
          h("div",{className:"site-preview__bar"},
            h("span",null,"Sticky mobile call bar"),
            h("span",{className:"chip chip--ok"},"Zero trackers"))),
        h("figcaption",{id:"sites-preview-title",className:"site-preview__cap"},
          h("span",null,"Shipped client site · Bay State Cleaning and Painting"),
          h("a",{href:"/case-study",className:"link"},"See before & after")))));
}

function SitesIncluded(){
  const items=[
    {name:'Clear calls to action',tag:'Conversion',body:"Your phone number and quote button stay easy to reach on every screen—without repeating the same form six times down the page.",status:'Mobile & desktop',tone:'ok'},
    {name:'Service & area pages',tag:'Local SEO',body:"Dedicated pages for each service you offer and the towns you cover, written in plain English for real customers.",status:'Structured copy'},
    {name:'Fast, static delivery',tag:'Reliability',body:"No bloated WordPress themes, no plugin updates to babysit, and no third-party ad trackers slowing down mobile connections.",status:'Zero maintenance'}
  ];
  return h("section",{className:"platform","aria-labelledby":"included-title"},
    h("div",{className:"container"},
      h("div",{className:"headblock headblock--split"},
        h("h2",{id:"included-title"},"Built for how local customers actually shop."),
        h("p",{className:"lead"},"A homeowner or property manager wants your phone number, your service area, and proof you’re legitimate—in three seconds.")),
      h("ul",{className:"index"},items.map(it=>h("li",{key:it.name,className:"index__row"},
        h("div",{className:"index__name"},h("h3",null,it.name),h("p",{className:"index__tag"},it.tag)),
        h("div",{className:"index__body"},h("p",null,it.body)),
        h("div",{className:"index__status"},
          h("span",{className:"chip"+(it.tone==='ok'?" chip--ok":"")},it.status))))),
      h("figure",{className:"rl-testimonial"},
        h("blockquote",null,"“Our old site didn’t reflect 25 years of real commercial work, and customers on their phones had to hunt just to call us. Rewrite Labs put a working preview in front of us, organized every service clearly, and got our quote and phone buttons front and center without any hassle.”"),
        h("figcaption",null,h("strong",null,"Richard Howard")," · Owner, Bay State Cleaning and Painting"))));
}

function SitesProcess(){
  return h("section",{className:"container changes","aria-labelledby":"how-title"},
    h("div",{className:"headblock headblock--split"},
      h("h2",{id:"how-title"},"How a redesign works."),
      h("p",{className:"lead"},"See your own site modernized before you commit to anything.")),
    h("ol",{className:"trail"},
      h("li",{className:"trail__row"},h("span",{className:"trail__who trail__who--person"},"1. Share"),h("span",null,"Send us your current website URL or business details.")),
      h("li",{className:"trail__row"},h("span",{className:"trail__who trail__who--tool"},"2. Preview"),h("span",null,"We put together a custom before-and-after mockup for your business.")),
      h("li",{className:"trail__row"},h("span",{className:"trail__who trail__who--person"},"3. Refine"),h("span",null,"Our team polishes the copy, photos, and layout for production.")),
      h("li",{className:"trail__row"},h("span",{className:"trail__who trail__who--tool"},"4. Launch"),h("span",null,"You approve the final site and we handle delivery end to end."))));
}

window.RLSites={SitesHero,SitesIncluded,SitesProcess};
})();
