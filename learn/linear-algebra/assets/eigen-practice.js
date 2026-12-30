(function(){
  'use strict';
  const tasks={
    A:{
      matrix:[2,1,1,2], values:[3,1,1,-1],
      polynomial:'(2−λ)²−1 = λ²−4λ+3 = (λ−3)(λ−1)',
      check:'A(1,1)ᵀ = (3,3)ᵀ，A(1,−1)ᵀ = (1,−1)ᵀ。'
    },
    C:{
      matrix:[4,1,2,3], values:[5,2,1,-2],
      polynomial:'(4−λ)(3−λ)−2 = λ²−7λ+10 = (λ−5)(λ−2)',
      check:'C(1,1)ᵀ = (5,5)ᵀ，C(1,−2)ᵀ = (2,−4)ᵀ。两支特征向量不平行，也不垂直。'
    }
  };
  if(typeof module!=='undefined')module.exports={tasks};
  if(typeof document==='undefined')return;
  document.querySelectorAll('[data-eigen-calculator]').forEach(lab=>{
    const head=lab.querySelector('.lab-head'), select=lab.querySelector('select');
    const tour=head.querySelectorAll('[data-calc-title],[data-calc-body],[data-calc-note],.step-controls');
    const switcher=document.createElement('div');
    switcher.setAttribute('role','group');
    switcher.setAttribute('aria-label','计算学习方式');
    switcher.innerHTML='<button type="button" data-calc-mode="show">逐步看演示</button><button type="button" data-calc-mode="active">先自己算</button>';
    select.parentElement.after(switcher);
    const active=document.createElement('div');
    active.dataset.activeCalculation='';
    head.append(active);
    // Build both sets before the shared course checker binds at DOMContentLoaded.
    // Switching modes preserves each matrix's draft on this page.
    const labels=['较大特征值','较小特征值','较大根对应的 y','较小根对应的 y'];
    for (const [key,task] of Object.entries(tasks)) {
      const [a,b,c,d]=task.matrix, [l,m,y,z]=task.values;
      const hint=`先检查 (${a}−λ)(${d}−λ)−${b}×${c} 是否等于 0。再分清两根的大小。`;
      const field=i=>`<label>${labels[i]}<input type="text" data-active-value="${i}" data-expected="${task.values[i]}"
        data-why="${i<2?hint:'把'+(i===2?'较大':'较小')+'的根代进第一行。固定 x=1 后，('+a+'−λ)+y 应等于 0。'}"
        aria-label="${key} 的${labels[i]}"></label>`;
      active.insertAdjacentHTML('beforeend',`
        <div data-number-check data-active-matrix="${key}" data-hint="${hint}" data-success="四格正确。用原矩阵把每支向量乘一次，两个分量都要符合相同的倍数。">
          <div class="formula"><span class="mini-equation">${key} =
            <span class="matrix">${task.matrix.map(n=>'<span>'+n+'</span>').join('')}</span></span></div>
          <h4>① 先求两个根</h4>
          <p>写出 det(${key}−λI)=0。可以只填一格就核对。</p>
          <div class="number-fields">${field(0)}${field(1)}</div>
          <details><summary>提示 · 哪些数字要减 λ？</summary>
            <p>只改主对角线。左上和右下相乘，再减去右上和左下的积。${hint}</p></details>
          <h4>② 对每个根各找一支特征向量</h4>
          <p>令 v=(1,y)ᵀ。分别把两个 λ 代回 (${key}−λI)v=0，先解第一行，再用第二行检验。</p>
          <details><summary>为什么这里可以固定 x=1？</summary>
            <p>先写 v=(x,y)ᵀ。第一行是 (${a}−λ)x+y=0。如果 x=0，就得 y=0，也就得不到特征向量。因此可以把整支向量除以 x，得到同一方向上的代表 (1,y/x)ᵀ。下面把这个新分量简记成 y。</p>
            <p>换一题要重查这个条件。例如对角矩阵 diag(2,3) 的特征值 3 对应竖直方向，所有特征向量的第一格都是 0。</p></details>
          <div class="number-fields">${field(2)}${field(3)}</div>
          <button type="button" data-active-check data-check-values>核对已填的格子</button>
          <p class="feedback" data-active-feedback data-check-output aria-live="polite"></p>
          <details><summary>核对完整推导</summary><ol>
            <li>det(${key}−λI) = ${task.polynomial}。两根依次为 ${l}、${m}。</li>
            <li>第一行给出 ${a}−λ+y=0，即 y=λ−${a}。较大根给 ${l}−${a}=${y}，较小根给 ${m}−${a}=${String(z).replace('-','−')}。</li>
            <li>回到原矩阵核对两个分量。${task.check}</li>
          </ol></details>
        </div>`);
    }
    let practice=false;
    function update(){
      tour.forEach(el=>el.hidden=practice);
      active.hidden=!practice;
      for(const item of active.children)item.hidden=item.dataset.activeMatrix!==select.value;
      for(const button of switcher.children)button.setAttribute('aria-pressed',String((button.dataset.calcMode==='active')===practice));
    }
    for(const button of switcher.children)button.addEventListener('click',()=>{
      practice=button.dataset.calcMode==='active';update();
    });
    select.addEventListener('change',update);
    update();
  });
  document.querySelectorAll('[data-diagonalization-lab]').forEach(lab=>{const stage=lab.querySelector('[data-diag-stage]');function highlight(){const value=stage.textContent.match(/^([0-3]) /)?.[1];lab.querySelectorAll('[data-diag-phase]').forEach(el=>{const current=el.dataset.diagPhase===value;el.classList.toggle('current-phase',current);if(current)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});}new MutationObserver(highlight).observe(stage,{childList:true,characterData:true,subtree:true});highlight();});
})();
