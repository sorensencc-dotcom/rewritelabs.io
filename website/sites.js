(function(){
const h=React.createElement;

function goWaitlist(){
  var el=document.getElementById("waitlist");
  if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
}

function SitesHero(){
  const stats=[
    ['Zero','Page bloat'],
    ['None','Ad trackers'],
    ['Always on','Mobile call CTA'],
    ['End to end','Delivery']
  ];
  const highlights=[
    {name:'Navigation',tag:'Focused',proof:'Services, areas, and contact'},
    {name:'Mobile bar',tag:'Sticky CTA',proof:'Tap-to-call and quote buttons'},
    {name:'Service pages',tag:'Structured',proof:'Dedicated page per service'},
    {name:'Hosting',tag:'Static edge',proof:'No plugins or theme updates'}
  ];
  return h("section",{className:"hero","aria-labelledby":"sites-title"},
    h("div",{className:"container hero__grid"},
      h("div",{className:"hero__text"},
        h("h1",{id:"sites-title"},"Fast, modern websites for local businesses."),
        h("p",{className:"lead hero__lead"},"Built to turn visitors into phone calls and quote requests. Mobile-first, zero ad trackers, and handled end to end."),
        h("div",{className:"hero__actions"},
          h("button",{type:"button",className:"btn btn--primary",onClick:goWaitlist},"Request a free preview"),
          h("a",{href:"/case-study",className:"btn btn--quiet"},"See a sample redesign"))),
      h("figure",{className:"record","aria-labelledby":"sites-record-title"},
        h("figcaption",{id:"sites-record-title",className:"record__head"},"Shipped client work: Bay State Painting & Cleaning"),
        h("dl",{className:"record__stats"},stats.map(([v,l])=>h("div",{key:l,className:"record__stat"},h("dt",null,l),h("dd",{className:"measured"},v)))),
        h("ul",{className:"record__stack"},highlights.map(s=>h("li",{key:s.name,className:"record__item"},
          h("span",{className:"record__name"},s.name," ",h("span",{className:"record__tag"},s.tag)),
          h("span",{className:"record__proof"},s.proof)))),
        h("div",{className:"record__foot"},
          h("ul",{className:"chips","aria-label":"Highlights"},
            h("li",{className:"chip chip--ok"},"Mobile ready"),
            h("li",{className:"chip chip--ok"},"No ad trackers"),
            h("li",{className:"chip chip--ok"},"Client approved")),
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
        h("p",{className:"lead"},"A homeowner looking for a contractor wants your phone number, your service area, and proof you’re legitimate—in three seconds.")),
      h("ul",{className:"index"},items.map(it=>h("li",{key:it.name,className:"index__row"},
        h("div",{className:"index__name"},h("h3",null,it.name),h("p",{className:"index__tag"},it.tag)),
        h("div",{className:"index__body"},h("p",null,it.body)),
        h("div",{className:"index__status"},
          h("span",{className:"chip"+(it.tone==='ok'?" chip--ok":"")},it.status)))))));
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
