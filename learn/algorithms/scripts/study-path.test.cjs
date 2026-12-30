// Run with node --test learn/algorithms/scripts/study-path.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {check} = require("../assets/quick-check.js");
const {picture, variable, stringTables} = require("../assets/walk-figures.js");
const {lessons} = require("../assets/course-manifest.json");
const pages = lessons.filter(l => l.published).map(l =>
  fs.readFileSync(path.resolve(__dirname, "..", l.path), "utf8"));

test("short answers accept exact equivalence and reject guesses, code or empty input", () => {
  for (const s of ["１／３", " 2 / 6 ", "⅓", "0.5/1.5", "−1 / -3"]) assert.equal(check(s,"1/3"),"correct");
  assert.equal(check(".25","1/4"),"correct");
  assert.equal(check("+02.00","2"),"correct");
  assert.equal(check("0","1"),"incorrect");
  assert.equal(check("0.33333333333333333333333","1/3"),"incorrect");
  for (const s of ["","   ","0/0","1/-0","2/","1/2/3","e","6+1","1 2","()","NaN","1".repeat(33)])
    assert.equal(check(s,"0"),"invalid",s);
});

test("both fields in each new problem agree with independent calculations", () => {
  const pairs = n => n*(n-1)/2;
  const doubled = n => { let total=0; for (let x=1;x<=n;x*=2) total+=x; return total; };
  const inv = xs => xs.reduce((r,x,i)=>r+xs.slice(i+1).filter(y=>y<x).length,0);
  const pivot = [8,3,6,3,9,2,4,1];
  const starts = Array.from({length:10},(_,i)=>i).filter(s=>s<6 && s+3>6);
  const stairs = [0,5];
  for (const fee of [2,1,7,3]) stairs.push(fee+Math.min(...stairs.slice(-2)));
  const expected = [
    [Math.floor(6/2),[-3,0,0,5,8,8].findIndex(x=>x>=4)], [pairs(6),pairs(6)+6],
    [doubled(31),doubled(32)], [3,3+2], [3**2*2,8+3*4+9*2+27],
    [inv([3,3,1,3,2])-inv([1,3,2]),inv([3,3,1,3,2])],
    [6-pivot.filter(x=>x<=3).length,[...pivot].sort((a,b)=>a-b)[5]], [Math.min(2,4),3],
    [4,6-4], [3,2], [Math.min(...starts),Math.max(...starts)], stairs.slice(-2),
    [2,Math.max(8,3+4+6)], [2,1], [3,2*4], [2,1],
    [2+9,Math.min(7+2,2+3+2,2+9)], [2+3,Math.min(4,2+3)], [6-4,4],
    [7-2+1,"2/6"], [7-3,7-2], [2+2,2+1], [2,4*3+3*2], [2,3-2]
  ];
  for (const [i,answers] of expected.entries()) {
    const html = pages[i];
    const card = html.split("data-quick-check>")[1].split("</section>")[0];
    const fields = [...card.matchAll(/data-value="([^"]+)" data-diagnosis="([^"]+)"/g)];
    assert.equal(fields.length,2,lessons[i].path);
    for (const [j,answer] of answers.entries()) {
      assert.equal(check(String(answer),fields[j][1]),"correct",lessons[i].path);
    }
    assert.match(card,/想想第一步[\s\S]+展开演算/);
    assert.match(html,/quick-check\.js\?v=/);
  }
});

test("one labelled illustration per written step, including all 18 short lessons", () => {
  let count=0;
  for (let n=7;n<=24;n++) {
    const page=pages[n-1];
    assert.ok(page.includes('data-figure="'+n+'"'));
    const rows = page.split("data-walk ")[1].split("</ol>")[0].match(/<li>/g);
    rows.forEach((_,i) => {
      const {body,caption}=picture(n,i);
      assert.ok(body && caption, n+" step "+i);
      assert.doesNotMatch(body + caption, /undefined|NaN|Infinity/);
      count++;
    });
  }
  assert.equal(count,88);
});

test("graph labels, residual direction and equal-cost routes track the worked problem", () => {
  const names = n => [...picture(n,2).body.matchAll(/<text[^>]*>(\w)<\/text>/g)].map(m=>m[1]);
  assert.deepEqual(names(19),["s","a","b","x","y","t"]);
  assert.deepEqual(names(24),["s","x","y","u","v","t"]);
  for (const n of [19,24]) {
    assert.match(picture(n,2).body,/edge back" transform="translate\(227 35\) rotate\(180\)/);
    assert.doesNotMatch(picture(n,3).body,/edge back/);
    assert.equal(picture(n,3).body.match(/edge used/g).length,6);
  }
  for (let w=0;w<=6;w++) {
    const {body}=variable("distance",w);
    assert.equal((body.match(/edge back/g)||[]).length,w===3 ? 2 : 0);
    assert.ok(body.endsWith(">"+Math.min(5,2+w)+"</td></tr></tbody></table>"));
  }
});

test("subsequence length and editing cost have different boundaries", () => {
  for (const [x,y,l,e] of [["CAT","CUT",2,1],["ABA","AA",2,1],["","CUT",0,3],["","",0,0]]) {
    const {L,E}=stringTables(x,y);
    assert.equal(L[x.length][y.length],l);
    assert.equal(E[x.length][y.length],e);
  }
});
