// This archive never fetches or submits anything. Saving across visits is opt-in.
(() => {
  "use strict";
  const KEY="qiyu-chat-history-v1", MAX_CHATS=20, MAX_PAIRS=40, MAX_CHARS=1000000;
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,"0")).join("");
  const text=(s,n)=>typeof s==="string" && s.length<=n;

  function init({tr,el,validQuestion,sensitive,restore,reset,canLeave}) {
    const $=key=>document.getElementById(key);
    const dialog=$("archive"), keep=$("keep-history"), list=$("history-list");
    let chats=[], current, durable=false, error=false, unreadable=false;

    // Treat persisted content as input, never as HTML, executable events, URLs or request bodies.
    function safeRow(r) {
      if (!r || !validQuestion(r.q) || !text(r.label,180) || !text(r.body,4096) ||
          sensitive(r.body) || !["sent","other","packing","checked","reset"].includes(r.kind)) return false;
      if (r.answer!==undefined && (!text(r.answer,1300) || !r.answer.trim() || sensitive(r.answer))) return false;
      if ((r.kind==="sent" || r.kind==="checked")!==!!r.answer) return false;
      if (r.fact!==undefined && (!text(r.fact,1300) || sensitive(r.fact))) return false;
      if (r.warning!==undefined && (r.kind!=="sent" || !text(r.warning,240) || sensitive(r.warning))) return false;
      if (r.comment!==undefined && (!r.comment || !["station","cloud"].includes(r.comment.via) ||
          !text(r.comment.text,1300) || sensitive(r.comment.text))) return false;
      if (r.offer!==undefined && !["explain","retry"].includes(r.offer)) return false;
      if (r.summary!==undefined && !text(r.summary,260)) return false;
      if (r.base!==undefined && (!text(r.base,540) || !/^[0-9x ×,个容器固定朝向体积件数优先]+$/.test(r.base))) return false;
      if (!r.note) return true;
      const n=r.note;
      return text(n.path,160) && /^(?:(?:algorithms|linear-algebra)\/lessons|knot-theory)\/[\w-]+\.html$/.test(n.path) &&
        text(n.id,80) && /^[\w-]+$/.test(n.id) && text(n.page,30) && text(n.topic,160) && text(n.text,1600) &&
        text(n.key,100) && text(n.next,100) && text(n.input,600) && !sensitive(n.input);
    }
    function decode(raw) {
      if (!raw || raw.length>MAX_CHARS) throw Error("archive");
      const data=JSON.parse(raw);
      if (!Array.isArray(data) || data.length>MAX_CHATS) throw Error("archive");
      const valid=data.filter(c=>c && text(c.id,24) && /^[0-9a-f]{24}$/.test(c.id) &&
        Number.isSafeInteger(c.time) && c.time>0 && c.time<8640000000000000 &&
        validQuestion(c.title) && typeof c.local==="boolean" && typeof c.refs==="boolean" && Array.isArray(c.rows) &&
        c.rows.length && c.rows.length<=MAX_PAIRS && c.rows.every(safeRow));
      if (valid.length!==data.length || new Set(valid.map(c=>c.id)).size!==valid.length) throw Error("corrupt");
      return valid;
    }
    function load() {
      try {
        const raw=localStorage.getItem(KEY);
        if (raw!==null) {
          try { chats=decode(raw); durable=true; }
          catch { unreadable=true; error=true; }
        }
      } catch { error=true; }
    }
    function write() {
      if (!durable) return true;
      try {
        const next=chats.slice();
        let data=JSON.stringify(next);
        while (data.length>MAX_CHARS && next.length>1) {
          next.pop();
          data=JSON.stringify(next);
        }
        if(data.length>MAX_CHARS) throw Error("size");
        localStorage.setItem(KEY,data);
        chats=next;
        error=false;
        return true;
      } catch {
        error=true;
        return false;
      }
    }

    function badge() {
      $("history-count").textContent=chats.length;
      $("history-count").hidden=!chats.length;
      $("history-label").textContent=tr("历史","History");
      $("history").setAttribute("aria-label",tr("历史对话","Chat history")+" ("+chats.length+")");
      $("history").classList.toggle("save-error",error && durable);
    }
    function update() {
      badge();
      if (!dialog.open) return;
      $("archive-title").textContent=tr("历史对话","Chat history");
      $("archive-close").textContent=tr("关闭","Close");
      $("keep-label").textContent=tr("在此浏览器保留历史","Keep history in this browser");
      keep.checked=durable;
      $("history-scope").textContent=durable
        ? tr("刷新或关闭后仍可查看。同一浏览器的使用者也能看到。关闭开关会移除已保存的副本。","Available after reopening. Others using this browser can read it. Turning this off removes the saved copy.")
        : tr("仅在当前标签页暂存，刷新或关闭后消失。开启后，现有及后续对话只保存在此浏览器。","This tab only until you reload or close it. Enable to keep current and future chats in this browser only.");
      $("history-notice").textContent=unreadable
        ? tr("本地历史数据无法读取，未覆盖原记录。当前对话可在此页查看。","Saved history is unreadable and has not been overwritten. This tab still works.")
        : error
        ? tr("无法确认本地存储状态。当前标签页仍可使用，之前保存的副本可能未更新。","Storage unavailable. This tab still works. Previously saved copies may be out of date.") : "";
      $("history-empty").hidden=!!chats.length;
      $("history-empty").textContent=tr("还没有历史对话。完成一轮问答后就会显示在这里。","No chats yet. Your first completed exchange will appear here.");
      $("history-limit").textContent=tr("最多 20 个对话，每个最近 40 轮。不跨设备同步。","Up to 20 chats, 40 turns each. No cross-device sync.");
      $("history-erase").textContent=tr("清空历史","Clear all");
      $("history-erase").hidden=!chats.length && !unreadable;
      list.replaceChildren();
      for (const chat of chats) {
        const item=el("li","","history-row"), open=el("button","","history-open"), del=el("button",tr("删除","Delete"),"history-delete");
        const title=chat.title.replace(/\s+/g," ");
        const when=new Date(chat.time).toLocaleString(tr("zh-CN","en"),{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
        const count=chat.rows.length;
        const mode=chat.local ? tr("讲义","Notes") : tr("聊天","Chat");
        const selected=current===chat.id;
        const meta=(selected?tr("当前 · ","Current · "):"")+mode+" · "+tr(count+" 轮",count+" turn"+(count===1?"":"s"))+" · "+when;
        if(selected) open.setAttribute("aria-current","true");
        open.append(el("span",title),el("small",meta));
        open.title=title;
        open.onclick=()=>{
          if (!selected && !canLeave()) return;
          dialog.close();
          if (selected) return;
          restore(chat);
          current=chat.id;
        };
        del.setAttribute("aria-label",tr("删除对话 ","Delete chat ")+title.slice(0,42));
        del.onclick=()=>{
          if (confirm(tr("从历史中删除这个对话？","Delete this conversation?"))) remove(chat.id);
        };
        item.append(open,del);
        list.append(item);
      }
    }

    function remove(key) {
      if ((!key || current===key) && current && !canLeave()) return;
      const before=chats;
      if (!key && unreadable) {
        try { localStorage.removeItem(KEY); unreadable=false; error=false; }
        catch { error=true;update();return; }
      }
      chats=key?chats.filter(c=>c.id!==key):[];
      if (!write()) chats=before;
      else if (current && (!key || current===key)) {current=null;reset();}
      update();
      $("archive-close").focus();
    }
    function record(row,local,refs) {
      if (!safeRow(row)) return false;
      const old=chats.find(c=>c.id===current);
      const chat={id:old?.id || id(),title:old?.title || row.q,time:Date.now(),local,refs,
        rows:[...(old?.rows || []),row].slice(-MAX_PAIRS)};
      current=chat.id;
      chats=[chat,...chats.filter(c=>c.id!==current)].slice(0,MAX_CHATS);
      const saved=write();
      update();
      return saved;
    }
    $("history").onclick=()=>{
      dialog.showModal();
      update();
      dialog.scrollTop=0;
    };
    $("archive-close").onclick=()=>dialog.close();
    $("history-erase").onclick=()=>{
      if(confirm(tr("清空所有历史对话？受信设备和课程进度不受影响。","Clear all chats? Device access and lesson progress are unaffected."))) remove();
    };
    keep.onchange=()=>{
      if (keep.checked) {
        // A second tab may already have saved newer chats. Merge by ID.
        try {
          const raw=localStorage.getItem(KEY);
          const existing=raw===null ? [] : decode(raw);
          const merged=new Map(existing.map(c=>[c.id,c]));
          for(const c of chats) if (!merged.has(c.id) || c.time>merged.get(c.id).time) merged.set(c.id,c);
          const before=chats;
          chats=[...merged.values()].sort((a,b)=>b.time-a.time).slice(0,MAX_CHATS);
          durable=true;
          if (!write()) {durable=false;chats=before;}
          else unreadable=false;
        } catch {error=true;}
      } else if (confirm(tr("移除此浏览器保存的聊天副本？当前标签页仍可查看，直到刷新或关闭。","Remove the saved copy? This tab will keep its history until you close or reload it."))) {
        try { localStorage.removeItem(KEY); durable=false; error=false; } catch { error=true; }
      }
      update();
    };
    // Avoid resurrecting a chat deleted from another tab. Do not opt other
    // open, memory-only tabs into persistent storage behind the user's back.
    window.addEventListener("storage",e=>{
      if(!durable || (e.key!==KEY && e.key!==null)) return;
      try {
        const raw=localStorage.getItem(KEY);
        if(raw===null) {durable=false;chats=[];}
        else chats=decode(raw);
        if (current && !chats.some(c=>c.id===current)) {current=null;reset(true);}
        error=false;
      } catch { error=true; }
      update();
    });
    load();
    return {record,update,start:()=>{current=null;}};
  }
  window.createChatHistory=init;
})();
