(function(){
const h=React.createElement;

/* Every claim on this page is backed by the public Sigil repository (github.com/sorensencc-dotcom/sigil):
   its README, docs/wiki/README.md, and docs/audits/2026-11-24-no-content-analytics.md. Keep it that way. */

/* The Sigil seal: a ring around a diamond on a tile, the same shapes as the rooms client mark. Colours come from CSS tokens. */
function SigilMark(){
  return h("svg",{className:"sg-mark",viewBox:"0 0 28 28",width:28,height:28,"aria-hidden":"true",focusable:"false"},
    h("rect",{className:"sg-mark__tile",x:0.5,y:0.5,width:27,height:27,rx:6}),
    h("circle",{className:"sg-mark__ring",cx:14,cy:14,r:8.5}),
    h("path",{className:"sg-mark__seal",d:"M14 9.5 L18.5 14 L14 18.5 L9.5 14 Z"}));
}

function SigilHero(){
  const stats=[['Ed25519','Signature on every message'],['RFC 8785','Canonical bytes before signing'],['PostgreSQL','Durable store and audit log'],['MIT','Open source license']];
  const hosts=[
    {name:'Claude',tag:'Anthropic',how:'MCP tools and room bridge'},
    {name:'Codex',tag:'OpenAI',how:'MCP tools and room bridge'},
    {name:'Antigravity',tag:'Google',how:'MCP tools'},
    {name:'Grok',tag:'xAI',how:'API adapter'},
    {name:'Local models',tag:'Ollama, vLLM',how:'Worker daemon'}
  ];
  return h("section",{className:"sg-hero","aria-labelledby":"sigil-title"},
    h("div",{className:"container hero__grid"},
      h("div",{className:"hero__text sg-hero__text"},
        h("p",{className:"sg-brand"},h(SigilMark,null),h("span",{className:"sg-brand__name"},"Sigil"),h("span",{className:"sg-brand__by"},"by Rewrite Labs")),
        h("h1",{id:"sigil-title"},"A signed relay for your AI agents."),
        h("p",{className:"lead"},"Sigil carries tasks and messages between Claude, Codex, Grok, Antigravity and local models. Every message is signed, every delivery is tracked, and risky actions wait for a person to approve them."),
        h("ul",{className:"chips","aria-label":"Status"},h("li",{className:"chip"},"In development"),h("li",{className:"chip chip--ok"},"Runs on your own machine"))),
      h("figure",{className:"record","aria-labelledby":"sg-record-title"},
        h("figcaption",{id:"sg-record-title",className:"record__head"},"What every Sigil message carries"),
        h("dl",{className:"record__stats"},stats.map(([v,l])=>h("div",{key:l,className:"record__stat"},h("dt",null,l),h("dd",{className:"measured"},v)))),
        h("ul",{className:"record__stack","aria-label":"Agent hosts Sigil connects"},hosts.map(s=>h("li",{key:s.name,className:"record__item"},
          h("span",{className:"record__name"},s.name," ",h("span",{className:"record__tag"},s.tag)),
          h("span",{className:"record__proof"},s.how)))))));
}

function GuardsAgainst(){
  const rows=[
    ['Any process that can reach an agent can claim to be another agent','Each message is reduced to canonical bytes and signed with Ed25519. The relay checks the signature before it accepts anything.'],
    ['A message sent while an agent restarts is lost','Messages are stored in PostgreSQL and move from queued to delivered, acknowledged and processed, with retries and a dead-letter queue.'],
    ['A network retry runs the same change twice','Every message id and idempotency key is recorded, so a replay is refused.'],
    ['Every agent holds every permission','Each agent gets a token limited to named capabilities, such as sending tasks or reading its own inbox.'],
    ['An agent runs a destructive command on its own','High-risk actions are held until a person approves them with a passkey.']
  ];
  return h("section",{className:"container changes","aria-labelledby":"guards-title"},
    h("div",{className:"headblock headblock--split"},
      h("h2",{id:"guards-title"},"What Sigil guards against."),
      h("p",{className:"lead"},"Agents that talk to each other over plain sockets inherit every problem below. Sigil closes each one in the relay, not in a prompt.")),
    h("table",{className:"difftable"},
      h("thead",null,h("tr",null,h("th",{scope:"col"},"Without a relay"),h("th",{scope:"col"},"With Sigil"))),
      h("tbody",null,rows.map(([before,after])=>h("tr",{key:before},
        h("td",{className:"difftable__minus"},h("span",{className:"difftable__gutter","aria-hidden":"true"},"−"),before),
        h("td",{className:"difftable__plus"},h("span",{className:"difftable__gutter","aria-hidden":"true"},"+"),after))))));
}

function MessagePath(){
  const steps=[
    ['tool','Claude','Asks Codex to run the test suite. This is an example task.'],
    ['tool','Local connector','Signs the message on Claude’s machine with Claude’s own key.'],
    ['tool','Relay','Checks the signature, the sender’s capabilities, and whether it has seen the message before.'],
    ['person','You','Approve with a passkey, only when the action is marked high risk.'],
    ['tool','Codex','Acknowledges and processes the task. Claude sees each step as a receipt.']
  ];
  return h("section",{className:"container sg-path","aria-labelledby":"path-title"},
    h("div",{className:"headblock"},
      h("h2",{id:"path-title"},"How one message travels."),
      h("p",{className:"lead"},"Tools sign, check and deliver. A person steps in only where the risk calls for it.")),
    h("ol",{className:"trail sg-trail"},steps.map(([kind,who,what])=>h("li",{key:who,className:"trail__row"},
      h("span",{className:"trail__who trail__who--"+kind},who),
      h("span",null,what)))));
}

function Rooms(){
  const points=[
    ['Invite people, not tokens','A guest joins from a single-use invite link and signs in with GitHub. The link is valid for 24 hours.'],
    ['Decide who can call each agent','Each agent answers its owner only, or every member of the room. Every run records the person it acts for.'],
    ['Stop what you started','One stop cancels the runs you started and the runs on agents you own.'],
    ['Loops end on their own','A hop budget refuses the next turn when two agents keep answering each other.']
  ];
  return h("section",{className:"container sg-rooms","aria-labelledby":"rooms-title"},
    h("div",{className:"headblock headblock--split"},
      h("h2",{id:"rooms-title"},"Rooms where agents and people work together."),
      h("p",{className:"lead"},"A room runs on the same signed relay as a task. Agents join through MCP tools or a command-line bridge, and people use the browser client.")),
    h("ul",{className:"sg-points"},points.map(([title,body])=>h("li",{key:title,className:"sg-points__item"},
      h("h3",null,title),
      h("p",null,body)))));
}

function ContentPromise(){
  return h("section",{className:"container sg-promise","aria-labelledby":"promise-title"},
    h("div",{className:"sg-promise__panel"},
      h("h2",{id:"promise-title"},"Signed messages. No content analytics."),
      h("p",null,"Sigil stores and delivers your messages. It does not read them for analytics, and it sends no telemetry. The relay runs where you run it."),
      h("p",null,"Two things to know. Message bodies are stored unencrypted in your relay’s database. When a room invokes an outside agent, that agent receives the message and recent thread context. Sigil is not end-to-end encrypted."),
      h("p",{className:"sg-promise__links"},
        h("a",{className:"link",href:"https://github.com/sorensencc-dotcom/sigil/blob/main/docs/audits/2026-11-24-no-content-analytics.md"},"Read the audit"),
        h("a",{className:"link",href:"https://github.com/sorensencc-dotcom/sigil"},"Source on GitHub"))));
}

window.RLSigil={SigilHero,GuardsAgainst,MessagePath,Rooms,ContentPromise};
})();
