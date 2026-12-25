(function(){
const h=React.createElement;

function Ph({label}){return h("div",{className:"specimen__ph"},label);}

function OldSite(){
  const services=['Commercial cleaning','Janitorial','Office cleaning','Property maintenance','Interior painting','Exterior painting','Residential painting','Power washing','Post-construction'];
  return h("div",{className:"old"},
    h("div",{className:"old__top"},h("span",null,"617-212-5562"),h("span",{className:"old__alert"},"Available 24/7")),
    h("div",{className:"old__nav"},
      h("div",{className:"old__name"},"Bay State Cleaning & Painting"),
      h("div",{className:"old__links"},h("span",null,"Home"),h("span",null,"Cleaning ▾"),h("span",null,"Painting ▾"),h("span",null,"Areas"),h("span",null,"About"),h("span",null,"Contact"))),
    h("div",{className:"old__body"},
      h("div",{className:"old__title"},"Commercial Cleaning & Painting in Watertown, MA:"),
      h("div",{className:"old__sub"},"Commercial Cleaning, Property Maintenance, Interior & Exterior Painting, Power Washing & More"),
      h("div",{className:"old__cta"},h("div",{className:"old__btn"},"Get an estimate"),h("div",{className:"old__phone"},"617-212-5562")),
      h(Ph,{label:"hero-photo.jpg"}),
      h("div",{className:"old__tags"},services.map(s=>h("span",{key:s},s))),
      h("div",{className:"old__text"},"Bay State Cleaning and Painting specializes in commercial cleaning, property maintenance, and painting for businesses and properties in Watertown and the Route 128 belt. Contact us today for reliable, insured service across all your commercial and residential needs…"),
      h(Ph,{label:"work-photo.jpg"}),
      h("div",{className:"old__text"},"Property managers and business owners across Greater Boston trust us for consistent upkeep, exterior power washing, and commercial painting…"),
      h("div",{className:"old__cta"},h("div",{className:"old__btn"},"Get an estimate"),h("div",{className:"old__phone"},"617-212-5562")),
      h("div",{className:"old__foot"},"\xA9 Bay State Cleaning and Painting | Watertown, MA")));
}

function NewSite(){
  const tabs=['Commercial Cleaning','Property Maintenance','Commercial & Residential Painting','Power Washing'];
  return h("div",{className:"bs-real"},
    h("div",{className:"bs-real__hero"},
      h("img",{className:"bs-real__img",src:"/img/baystate-hero-960.webp",srcSet:"/img/baystate-hero-960.webp 960w, /img/baystate-hero-1344.webp 1344w",sizes:"(max-width: 60rem) 100vw, 660px",alt:"Red brick commercial building in Watertown with freshly painted white trim",loading:"lazy"}),
      h("div",{className:"bs-real__scrim","aria-hidden":"true"}),
      h("div",{className:"bs-real__nav"},
        h("span",{className:"bs-real__brand"},"Bay State Cleaning & Painting"),
        h("div",{className:"bs-real__links"},h("span",null,"Services"),h("span",null,"About"),h("span",null,"Contact"),h("span",{className:"bs-real__tel"},"617-212-5562"))),
      h("div",{className:"bs-real__content"},
        h("div",{className:"bs-real__h1"},"Commercial care for Route 128 properties."),
        h("div",{className:"bs-real__sub"},"Cleaning, property maintenance, painting, and power washing. Insured, owner-operated by Richard Howard for 25 years."),
        h("div",{className:"bs-real__cta"},"Call 617-212-5562"))),
    h("div",{className:"bs-real__section"},
      h("div",{className:"bs-real__h2"},"One insured vendor for the whole property"),
      h("div",{className:"bs-real__intro"},"Historically commercial across Greater Boston, with residential painting now available inside the Route 128 belt."),
      h("div",{className:"bs-real__tabs"},tabs.map((t,i)=>h("div",{key:t,className:"bs-real__tab"+(i===0?" is-active":"")},h("span",null,t),h("span",null,"→")))),
      h("div",{className:"bs-real__panel"},
        h("strong",null,"Commercial Cleaning"),
        h("span",null,"Reliable commercial cleaning for offices, storefronts, and managed buildings inside the Route 128 belt."))),
    h("div",{className:"bs-real__cta-band"},
      h("div",null,
        h("strong",null,"Need a reliable crew for your property?"),
        h("span",null,"Owner-operated by Richard Howard · 25 years in business · Insured")),
      h("div",{className:"bs-real__cta"},"Get a Quote")),
    h("div",{className:"bs-real__foot"},
      h("div",{className:"bs-real__foot-row"},
        h("span",null,h("strong",null,"Bay State Cleaning and Painting")," · Watertown, MA"),
        h("span",null,"617-212-5562 · Available 24/7")),
      h("div",{className:"bs-real__foot-bot"},
        h("span",null,"\xA9 Bay State Cleaning and Painting"),
        h("span",null,"Website by Rewrite Labs"))));
}

function CaseStudyHeader(){
  return h("section",{className:"container cs-header"},
    h("h1",null,"A real client redesign: Bay State Cleaning and Painting."),
    h("p",{className:"lead cs-header__lede"},"Bay State Cleaning and Painting has served Watertown and the Route 128 belt for 25 years. We replaced an outdated, cluttered web presence with a fast static site built around commercial cleaning, property maintenance, painting, and power washing—with one-tap calling and dedicated service pages."));
}

function CompareGrid(){
  return h("section",{className:"container cs-compare","aria-label":"Before and after"},
    h("figure",{className:"specimen specimen--old"},
      h("div",{className:"specimen__page","aria-hidden":"true"},h(OldSite,null)),
      h("figcaption",{className:"specimen__cap"},"Before: cluttered contractor layout")),
    h("figure",{className:"specimen specimen--new"},
      h("div",{className:"specimen__page","aria-hidden":"true"},h(NewSite,null)),
      h("figcaption",{className:"specimen__cap"},"After: shipped at ",h("a",{href:"https://baystatecleaningandpainting.com",target:"_blank",rel:"noopener noreferrer",className:"link"},"baystatecleaningandpainting.com"))));
}

function WhatChanged(){
  const rows=[
    ['Crowded navigation with buried service details','Focused top navigation plus dedicated pages for each of the four core services'],
    ['Phone number and quote path hard to reach on mobile','Always-visible sticky mobile call bar and clear quote CTA'],
    ['Long, generic paragraphs written around keywords','Plain-English copy highlighting 25 years in business and Route 128 coverage'],
    ['Heavy template with third-party bloat','Fast static Astro build with zero ad trackers'],
    ['Trust signals hidden at the bottom of the page','Owner-operated, insured, and 25-year track record surfaced right in the hero']
  ];
  return h("section",{className:"container changes","aria-labelledby":"changes-title"},
    h("h2",{id:"changes-title"},"What we changed"),
    h("table",{className:"difftable"},
      h("thead",null,h("tr",null,h("th",{scope:"col"},"Before"),h("th",{scope:"col"},"After"))),
      h("tbody",null,rows.map(([before,after])=>h("tr",{key:before},
        h("td",{className:"difftable__minus"},h("span",{className:"difftable__gutter","aria-hidden":"true"},"−"),before),
        h("td",{className:"difftable__plus"},h("span",{className:"difftable__gutter","aria-hidden":"true"},"+"),after))))),
    h("figure",{className:"rl-testimonial"},
      h("blockquote",null,"“Our old site didn’t reflect 25 years of real commercial work, and customers on their phones had to hunt just to call us. Rewrite Labs put a working preview in front of us, organized every service clearly, and got our quote and phone buttons front and center without any hassle.”"),
      h("figcaption",null,h("strong",null,"Richard Howard")," · Owner, Bay State Cleaning and Painting")),
    h("div",{className:"changes__cta"},h("a",{className:"btn btn--primary",href:"/sites#waitlist"},"Request a free site preview")));
}

window.RLCaseStudy={CaseStudyHeader,CompareGrid,WhatChanged};
})();
