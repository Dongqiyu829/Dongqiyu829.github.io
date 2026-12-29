// Only for Playwright route mocks. Reject every non-probe request to this URL.
const assert=require("node:assert/strict");
const url="https://qa-sg.dongqiyu.cn:10443/v1/device";
async function handle(route,origin){
  const req=route.request();
  if(req.url()!==url)return false;
  const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"Content-Type, X-Site-Device","Access-Control-Allow-Methods":"POST"};
  if(req.method()==="OPTIONS")await route.fulfill({status:204,headers:cors});
  else {
    assert.equal(req.method(),"POST");
    assert.deepEqual(req.postDataJSON(),{action:"probe"});
    const h=req.headers();
    assert.equal(h["x-site-device"],"probe");assert.ok(!h.authorization&&!h.cookie&&!h.referer);
    await route.fulfill({headers:cors,json:{state:"reachable",time:Date.now()}});
  }
  return true;
}
module.exports={url,handle,install:(ctx,origin)=>ctx.route(url,r=>handle(r,origin))};
