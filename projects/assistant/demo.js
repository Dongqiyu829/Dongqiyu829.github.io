(() => {
  const $ = id => document.getElementById(id);
  const copy = Array.from(document.querySelectorAll("[data-en]"), e=>[e,e.textContent]);
  let zh = /^zh/i.test(navigator.language);
  const t=(cn,en)=>zh?cn:en;
  function render() {
    document.documentElement.lang=zh?"zh-CN":"en";
    document.title=t("一句提问的旅程","Who answers your question?")+" · Hybrid AI Assistant";
    $("lang").textContent=t("EN","中文");
    for (const [e,cn] of copy) e.textContent=zh?cn:e.dataset.en;
    const ai=$("ai").checked, allowed=$("visitor").checked, gpu=$("gpu").checked, cloud=$("cloud").checked;
    const device=ai&&allowed&&gpu, fallback=ai&&allowed&&!gpu&&cloud;
    $("routing").classList.toggle("active",ai);
    $("station").classList.toggle("active",device);
    $("fallback").classList.toggle("active",fallback);
    $("outcome").textContent=device?t("站主显卡生成","Site GPU"):fallback?t("云端接手","Cloud fallback"):t("本机显示讲义","Local excerpt");
    $("usage").textContent=t("云端模型调用 "+Number(fallback)+" 次",Number(fallback)+" Workers AI call"+(fallback?"":"s"));
    $("why").textContent=!ai?t("在线问答已关闭。浏览器只查找原文，问题留在本机。","AI is off. The browser finds an excerpt without sending the question."):
      !allowed?t("访客额度已用完。两种在线模型都跳过，仍然能回到推理步骤。","The visitor has reached the daily limit. Neither model runs. The reasoning is still in the notes."):
      device?t("设备通过探测，Worker 把问题和讲义发给它。"+(cloud?"云端留作备用。":"即使云端没有余量，这条请求也能完成。"),"The laptop passed the probe. The Worker relays the question and note to it. "+(cloud?"The cloud stays in reserve.":"The laptop can still answer without a cloud model allowance.")):
      fallback?t("显卡忙或离线。Worker 使用一次云端模型额度，访客只计一次请求。","The GPU is busy or offline. The Worker calls the cloud model once. The visitor is charged one request."):
      t("设备不可用，云端也无法接手。浏览器展示已有资料，不会编造模型的回答。","Neither provider is available. The browser displays the original passage and identifies it as a local result.");
  }
  $("lang").onclick=()=>{zh=!zh;render();};
  $("switches").addEventListener("change",render);
  render();
})();
