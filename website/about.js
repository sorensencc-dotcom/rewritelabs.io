(function(){
const h=React.createElement;

function AboutHeader(){
  return h("section",{className:"container cs-header"},
    h("h1",null,"About Rewrite Labs"),
    h("p",{className:"lead cs-header__lede"},"Automation that runs on your own ground. Rewrite Labs builds AI tools that keep your data and keys on your machines. It also publishes AI briefings and makes websites for local service businesses. Rewrite Labs is a brand of Cast Iron Productions LLC."));
}

function WhatWeBuild(){
  const items=[
    {name:'Automation on your ground',tag:'AI tools',body:"TRM, Sigil, Toolforge and kb-sync follow one rule. Your data and keys stay on your own machines. Each job goes to the best model or service for it.",chip:'In development',links:[['Explore the platform','/#platform']]},
    {name:'Sigil Rooms',tag:'Hosted',body:"Rooms where agents and people work together. There is no public signup.",chip:'Invite only',links:[['Open Rooms','https://rooms.rewritelabs.io'],['How Sigil works','/sigil']]},
    {name:'Websites',tag:'Local service businesses',body:"Fast static sites with clear service pages and one-tap calling. Bay State Cleaning and Painting, in Watertown, Massachusetts, is a client.",links:[['Website redesigns','/sites'],['Read the case study','/case-study']]}
  ];
  return h("section",{className:"container changes","aria-labelledby":"build-title"},
    h("h2",{id:"build-title"},"What we build."),
    h("ul",{className:"index"},items.map(it=>h("li",{key:it.name,className:"index__row"},
      h("div",{className:"index__name"},h("h3",null,it.name),h("p",{className:"index__tag"},it.tag)),
      h("div",{className:"index__body"},h("p",null,it.body)),
      h("div",{className:"index__status"},
        it.chip?h("span",{className:"chip"},it.chip):null,
        it.links.map(([label,href])=>h("a",{key:href,href,className:"link"},label)))))));
}

function Briefing(){
  return h("section",{className:"container about-block","aria-labelledby":"briefing-title"},
    h("div",{className:"headblock"},
      h("h2",{id:"briefing-title"},"A daily briefing."),
      h("p",{className:"lead"},"The AI News Feed is for builders and operators. It weighs mentions across eight curated sources and checks claims against primary sources. It also tracks whether each theme is accelerating or fading over seven days.")),
    h("p",null,h("a",{href:"/ai-news-feed/",className:"link"},"Read the AI News Feed")," · ",h("a",{href:"/blog/",className:"link"},"Read the blog")));
}

function HowWeWork(){
  const rows=[
    ['tool','Operator-run','Rewrite Labs is run by its founder.'],
    ['tool','Evidence first','TRM, our research engine, works to one rule. If there is no evidence, there is no claim.'],
    ['person','A person decides','In Sigil, risky actions wait for a human to approve. A website launches only after its owner approves it.']
  ];
  return h("section",{className:"container about-block","aria-labelledby":"work-title"},
    h("div",{className:"headblock"},h("h2",{id:"work-title"},"How we work.")),
    h("ul",{className:"trail"},rows.map(([kind,who,what])=>h("li",{key:who,className:"trail__row"},
      h("span",{className:"trail__who trail__who--"+kind},who),
      h("span",null,what)))));
}

function Founder(){
  return h("section",{className:"container about-block","aria-labelledby":"founder-title"},
    h("div",{className:"headblock"},
      h("h2",{id:"founder-title"},"Who runs it."),
      h("p",{className:"lead"},"Chris Sorensen is the founder of Rewrite Labs, based in Tampa, Florida.")));
}

/* Same form as content-site/src/components/NewsletterSignup.astro; newsletter.js drives both. */
function Newsletter(){
  return h("aside",{className:"newsletter-box","aria-labelledby":"nl-about-title"},
    h("h2",{id:"nl-about-title",className:"newsletter-box__title"},"Get it by email, once a week."),
    h("p",null,"A weekly digest of the week's briefings, one takeaway, and one thing to test. Pick the track you want."),
    h("form",{className:"newsletter","data-source":"about",noValidate:true},
      h("div",{className:"newsletter__fields"},
        h("fieldset",{className:"newsletter__tracks"},
          h("legend",{className:"sr-only"},"Tracks"),
          h("label",{className:"newsletter__track"},h("input",{type:"checkbox",name:"track",value:"operator",defaultChecked:true})," ",h("span",null,h("strong",null,"Operator Notes")," for builders running AI in production")),
          h("label",{className:"newsletter__track"},h("input",{type:"checkbox",name:"track",value:"field"})," ",h("span",null,h("strong",null,"Field Notes")," for local service owners whose website books the job"))),
        h("div",{className:"signup__fields"},
          h("label",{className:"sr-only",htmlFor:"nl-about-email"},"Email address"),
          h("input",{id:"nl-about-email",className:"signup__input",name:"email",type:"email",autoComplete:"email",placeholder:"you@business.com",required:true}),
          h("div",{className:"hp","aria-hidden":"true"},h("label",null,"Leave this field empty",h("input",{type:"text",name:"website",tabIndex:-1,autoComplete:"off"}))),
          h("button",{type:"submit",className:"btn btn--quiet"},"Subscribe"))),
      h("p",{className:"newsletter__note",role:"status","aria-live":"polite"},"Free. Unsubscribe any time. Not the product waitlist. ",h("a",{href:"/privacy"},"Privacy")," · ",h("a",{href:"/ai-news-feed/rss.xml"},"RSS"))),
    h("noscript",null,h("p",{className:"newsletter__note"},"Turn on JavaScript to subscribe here, or follow by ",h("a",{href:"/ai-news-feed/rss.xml"},"RSS"),".")));
}

function Contact(){
  return h("section",{className:"container about-block about-block--last","aria-labelledby":"contact-title"},
    h("div",{className:"headblock"},
      h("h2",{id:"contact-title"},"Get in touch."),
      h("p",{className:"lead"},"Questions about the tools or a website for your business? Send an email.")),
    h("div",{className:"changes__cta"},h("a",{className:"btn btn--primary",href:"mailto:info@rewritelabs.io"},"Email info@rewritelabs.io")),
    h(Newsletter));
}

window.RLAbout={AboutHeader,WhatWeBuild,Briefing,HowWeWork,Founder,Contact};
})();
