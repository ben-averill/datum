import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{i as t}from"./iframe-D5p2MFiC.js";import{O as n,k as r,o as i,s as a,u as o}from"./blocks-Cua-cEV4.js";import"./status-Bhvk02nP.js";import"./analysis-C0h6eDkr.js";import"./manifest-CWtBCWgc.js";import{n as s,t as c}from"./analysis-D4zgheHp.js";var l;function u(){return(u=e((()=>{l=`# Changelog

Written by \`ds release\` (ADR 041): each release's API changes, compared with the snapshot of the release before it
in \`releases/\`, and the pull requests merged since. Do not edit; what is not yet released is on Storybook's
Architecture / Releases page.

## 0.1.0 (2026-12-28)

First release.

- Components: \`button\`, \`icon\`.
- 90 bindable tokens, 28 icons, and 3 skills.

### Pull requests

- Record the GitHub repo and branch protection ([#1](https://github.com/ben-averill/datum/pull/1))
- Record the handoff test result on GitHub ([#3](https://github.com/ben-averill/datum/pull/3))
- Close milestone 1; propose the milestone 2 token pipeline ([#4](https://github.com/ben-averill/datum/pull/4))
- m2-resolver: resolver adapter, tokens/, and ds build ([#5](https://github.com/ben-averill/datum/pull/5))
- m2-oklch: OKLCH scales and the contrast gate ([#6](https://github.com/ben-averill/datum/pull/6))
- Fill out the semantic tier; allow several contrast pairs per token ([#7](https://github.com/ben-averill/datum/pull/7))
- m2-axes: completeness, cross-axis, naming, and collision checks ([#8](https://github.com/ben-averill/datum/pull/8))
- Add the provisional shared control tier and its admission rule ([#9](https://github.com/ben-averill/datum/pull/9))
- Add the fixed type scale and typography composites ([#10](https://github.com/ben-averill/datum/pull/10))
- Add icon size tokens tied to the type scale ([#11](https://github.com/ben-averill/datum/pull/11))
- Add the CSS token output and ds build --check ([#12](https://github.com/ben-averill/datum/pull/12))
- Add the TypeScript token output ([#13](https://github.com/ben-averill/datum/pull/13))
- Add the Figma variable payload ([#14](https://github.com/ben-averill/datum/pull/14))
- Add the Swift token output ([#15](https://github.com/ben-averill/datum/pull/15))
- Add the token explorer ([#16](https://github.com/ben-averill/datum/pull/16))
- Record ADRs 004 to 008 for the token pipeline ([#17](https://github.com/ben-averill/datum/pull/17))
- Wrap up milestone 2: delete spike/ and update the docs ([#18](https://github.com/ben-averill/datum/pull/18))
- Style the Storybook pages with Datum tokens and close milestone 2 ([#19](https://github.com/ben-averill/datum/pull/19))
- Add the component spec schema and validate specs ([#20](https://github.com/ben-averill/datum/pull/20))
- Accept the spec format proposal ([#21](https://github.com/ben-averill/datum/pull/21))
- Add composition to component specs ([#22](https://github.com/ben-averill/datum/pull/22))
- Add accessibility and behavior contracts to component specs ([#23](https://github.com/ben-averill/datum/pull/23))
- Add component categories driving Storybook navigation ([#24](https://github.com/ben-averill/datum/pull/24))
- Add the icon set as a foundation and a Media category for Icon ([#25](https://github.com/ben-averill/datum/pull/25))
- Expand each spec into a resolved table and check contrast on it ([#27](https://github.com/ben-averill/datum/pull/27))
- Add the Icon spec and an icon prop type checked against the icon set ([#28](https://github.com/ben-averill/datum/pull/28))
- Update the brief to match the decisions made since it was written ([#30](https://github.com/ben-averill/datum/pull/30))
- Add the icon stroke width token and keep strokes one width at every size ([#31](https://github.com/ben-averill/datum/pull/31))
- Record milestone 3's decisions as ADRs 012 to 016 ([#32](https://github.com/ben-averill/datum/pull/32))
- Close milestone 3: accept ADRs 009 to 016 and set Button's disabled and loading to the industry default ([#33](https://github.com/ben-averill/datum/pull/33))
- Propose React Aria Components as the headless primitive for generated React ([#34](https://github.com/ben-averill/datum/pull/34))
- Generate the React Icon from its spec with ds generate ([#35](https://github.com/ben-averill/datum/pull/35))
- Generate the React Button on React Aria Components ([#36](https://github.com/ben-averill/datum/pull/36))
- Add a loading label so a loading Button can say what is happening ([#37](https://github.com/ben-averill/datum/pull/37))
- Check that components follow the reading direction ([#38](https://github.com/ben-averill/datum/pull/38))
- Let components that fill their parent respond to its width ([#39](https://github.com/ben-averill/datum/pull/39))
- Bring the generated stories to main (PR 40 merged into m4/container) ([#41](https://github.com/ben-averill/datum/pull/41))
- Prepare the milestone 4 review ([#42](https://github.com/ben-averill/datum/pull/42))
- Close milestone 4: accept ADRs 018, 019, and 021 ([#43](https://github.com/ben-averill/datum/pull/43))
- Test every story for accessibility and check each spec's contract (m5-a11y-tests) ([#44](https://github.com/ben-averill/datum/pull/44))
- Compare every story's screenshot with a Linux reference image (m5-visual) ([#45](https://github.com/ben-averill/datum/pull/45))
- Snapshot every generator stage from one frozen sample project (m5-snapshots) ([#46](https://github.com/ben-averill/datum/pull/46))
- m5-lint: fail generation on a raw value in component CSS and name its token (ADR 025) ([#47](https://github.com/ben-averill/datum/pull/47))
- Gate every pull request through one required check (ADR 026) ([#48](https://github.com/ben-averill/datum/pull/48))
- Add the spec-reviewer and accessibility-checker subagents (ADR 027) ([#49](https://github.com/ben-averill/datum/pull/49))
- Prepare the milestone 5 review ([#50](https://github.com/ben-averill/datum/pull/50))
- Close milestone 5 ([#51](https://github.com/ben-averill/datum/pull/51))
- Propose analysis pages and an authoring log in Storybook ([#52](https://github.com/ben-averill/datum/pull/52))
- Read agent transcripts into an authoring log shown in Storybook (ADR 028) ([#53](https://github.com/ben-averill/datum/pull/53))
- Bring the authoring log to main (PR 53) ([#54](https://github.com/ben-averill/datum/pull/54))
- Fix the reviewers' Button findings before Figma (ADR 029) ([#55](https://github.com/ben-averill/datum/pull/55))
- Bring the Button fixes to main (PR 55) ([#56](https://github.com/ben-averill/datum/pull/56))
- Generate Figma from the specs and tokens as Plugin API chunks (ADR 030) ([#57](https://github.com/ben-averill/datum/pull/57))
- ds figma sync: run the Figma chunks with one command (ADR 031) ([#58](https://github.com/ben-averill/datum/pull/58))
- Code Connect: templates generated from the specs, linked by ds figma sync (ADR 032) ([#59](https://github.com/ben-averill/datum/pull/59))
- Record the Code Connect publish results (ADR 032) ([#60](https://github.com/ben-averill/datum/pull/60))
- Update the authoring log for this session ([#61](https://github.com/ben-averill/datum/pull/61))
- Act on the milestone 6 review: ds sync, real change counts, code font, Code Connect from CI ([#62](https://github.com/ben-averill/datum/pull/62))
- Propose generated component docs (m7-docs) ([#63](https://github.com/ben-averill/datum/pull/63))
- Generate component docs: packages/docs/ and each component's Docs page (m7-docs, ADR 033) ([#64](https://github.com/ben-averill/datum/pull/64))
- Run the steps a change affects automatically: ds sync from pipeline.yaml, npm run dev, and agent and pre-commit hooks (ADR 034) ([#65](https://github.com/ben-averill/datum/pull/65))
- Accept ADR 034 and propose the living pipeline diagram ([#66](https://github.com/ben-averill/datum/pull/66))
- Build the living pipeline diagram (m7-diagram, ADR 035) ([#67](https://github.com/ben-averill/datum/pull/67))
- Bring the README up to milestone 7 ([#68](https://github.com/ben-averill/datum/pull/68))
- Build the Dependencies and Styling pages, with a blast radius per token and component (ADR 036) ([#69](https://github.com/ben-averill/datum/pull/69))
- Propose the change lifecycle playbooks (m7-playbooks) ([#70](https://github.com/ben-averill/datum/pull/70))
- Change lifecycle playbooks: the build that missed PR 70 (m7-playbooks, ADR 037) ([#71](https://github.com/ben-averill/datum/pull/71))
- manifest.json, llms.txt, and the Agents / Manifest page: the merge PR 72 meant (m7-manifest, ADR 038) ([#73](https://github.com/ben-averill/datum/pull/73))
- Generate DESIGN.md per brand in Google Labs' design.md format (m7-design-md) ([#74](https://github.com/ben-averill/datum/pull/74))
- Publish agent skills (m7-skills) ([#75](https://github.com/ben-averill/datum/pull/75))
- Semantic versioning and a generated changelog (m7-versioning) ([#76](https://github.com/ben-averill/datum/pull/76))
`})))()}function d(){return m.released?(0,p.jsxs)(`div`,{className:`ds-status`,children:[(0,p.jsxs)(`p`,{children:[`Released: `,(0,p.jsx)(_,{children:m.released}),`.`,` `,m.bump?(0,p.jsxs)(p.Fragment,{children:[`The API changes below need a `,(0,p.jsx)(`strong`,{children:m.bump}),` release, `,(0,p.jsx)(_,{children:m.next}),`.`]}):(0,p.jsx)(p.Fragment,{children:`No API change since. Any other change to the outputs makes the next release a patch.`})]}),g.map(([e,t])=>{let n=m.changes.filter(t=>t.kind===e);return n.length?(0,p.jsxs)(`section`,{"aria-labelledby":`unreleased-${e}`,children:[(0,p.jsx)(`h3`,{id:`unreleased-${e}`,children:t}),(0,p.jsx)(`ul`,{children:n.map(e=>(0,p.jsx)(`li`,{children:v(e.text)},e.text))})]},e):null})]}):(0,p.jsxs)(`p`,{children:[`Not released yet: package.json is at `,(0,p.jsx)(_,{children:m.version}),`. The first `,(0,p.jsx)(_,{children:`ds release`}),` cuts `,(0,p.jsx)(_,{children:m.next}),`.`]})}function f(){if(!h)return(0,p.jsx)(`p`,{className:`ds-muted`,children:`No CHANGELOG.md yet: ds release writes it with the first release.`});let e=h.replace(/^# Changelog\n[\s\S]*?(?=\n## )/,``);return(0,p.jsx)(`div`,{className:`ds-status ds-dm-body`,children:(0,p.jsx)(i,{options:{overrides:{a:{component:y},h2:{component:`h3`},h3:{component:`h4`}}},children:e})})}var p,m,h,g,_,v,y;function b(){return(b=e((()=>{u(),o(),s(),p=t(),{release:m}=c,h=Object.values([l])[0],g=[[`breaking`,`Breaking`],[`removed`,`Removed`],[`deprecated`,`Deprecated`],[`added`,`Added`],[`changed`,`Changed`]],_=({children:e})=>(0,p.jsx)(`code`,{children:e}),v=e=>e.split(/(`[^`]+`)/).map((e,t)=>e.startsWith("`")?(0,p.jsx)(_,{children:e.slice(1,-1)},t):e),y=({href:e,children:t})=>(0,p.jsx)(`a`,{href:e,target:`_blank`,rel:`noreferrer`,children:t})})))()}function x(e){let t={code:`code`,h1:`h1`,h2:`h2`,li:`li`,p:`p`,strong:`strong`,ul:`ul`,...r(),...e.components};return(0,C.jsxs)(C.Fragment,{children:[(0,C.jsx)(a,{title:`Architecture/Releases`}),`
`,(0,C.jsx)(t.h1,{id:`releases`,children:`Releases`}),`
`,(0,C.jsxs)(t.p,{children:[`Datum releases as one version: the tokens, icons, React components, Figma library, docs, manifest, and skills all carry it (ADR 041). `,(0,C.jsx)(t.code,{children:`ds release`}),` compares the API with a snapshot of the last release in `,(0,C.jsx)(t.code,{children:`releases/`}),` and computes the bump:`]}),`
`,(0,C.jsxs)(t.ul,{children:[`
`,(0,C.jsxs)(t.li,{children:[(0,C.jsx)(t.strong,{children:`Major:`}),` anything removed or made incompatible.`]}),`
`,(0,C.jsxs)(t.li,{children:[(0,C.jsx)(t.strong,{children:`Minor:`}),` anything added.`]}),`
`,(0,C.jsxs)(t.li,{children:[(0,C.jsx)(t.strong,{children:`Patch:`}),` anything else.`]}),`
`]}),`
`,(0,C.jsx)(t.p,{children:`Before 1.0, each level steps down one. The owner can raise the bump with a reason, never lower it. Each release writes the version, its snapshot, and its changelog section on a release branch. On merge, the Release workflow tags it and creates a GitHub Release with the packed packages.`}),`
`,(0,C.jsx)(t.h2,{id:`unreleased`,children:`Unreleased`}),`
`,(0,C.jsx)(d,{}),`
`,(0,C.jsx)(t.h2,{id:`changelog`,children:`Changelog`}),`
`,(0,C.jsx)(f,{})]})}function S(e={}){let{wrapper:t}={...r(),...e.components};return t?(0,C.jsx)(t,{...e,children:(0,C.jsx)(x,{...e})}):x(e)}var C;function w(){return(w=e((()=>{C=t(),n(),o(),b()})))()}w();export{S as default};