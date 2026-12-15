/* MX Notes — local-first rich-text workspace, Cloudflare D1 owner sync. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uuid=()=>crypto?.randomUUID?.()||'note-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const stamp=()=>new Date().toISOString();
  const STORE='mxnotes.workspace.v1',VIEW='mxnotes.ui.v3',THEME='mxnotes.appearance.theme',FONT='mxnotes.appearance.font',FONT_SIZE='mxnotes.appearance.fontSize',AUTOCORRECT='mxnotes.writing.autocorrect',VERIFIED='mxnotes.d1.lastVerified';
  const SWAP_DELAY=1450;
  const seeded=()=>({
    version:3,folderTrash:{},updatedAt:'2025-01-01T00:00:00.000Z',foldersUpdatedAt:'2025-01-01T00:00:00.000Z',folderParents:{},folderOrder:[],noteOrder:{},organizationUpdatedAt:'2025-01-01T00:00:00.000Z',
    folders:[],
    notes:[
      {id:'welcome',title:'A calmer mind',folder:'Life',html:'<h2>Thoughts on a simpler life</h2><p>Lately I’ve been thinking a lot about how much calmer life feels when things are simple. Not easier, but simpler. Fewer tabs, fewer commitments, fewer things fighting for my attention.</p><p>It’s not about doing less, but about making space for what actually matters.</p><ul><li>More time for deep work</li><li>A cleaner headspace</li><li>People who feel like home</li><li>A life that feels intentional</li></ul><blockquote>Simplicity is not the absence of things, but the presence of what matters.</blockquote><h2>Related</h2><p>Keep the ideas connected: <a data-note-id="habits">Habits</a> · <a data-note-id="focus">Focus</a> · <a data-note-id="morning">A better morning</a></p>',updatedAt:'2025-01-01T00:00:00.000Z'},
      {id:'habits',title:'Habits',folder:'Life',html:'<h2>Small things, often</h2><p>Good habits create space for a calmer mind.</p><ul><li>Read every day</li><li>Move my body</li><li>Protect the morning</li></ul><p><a data-note-id="welcome">A calmer mind</a></p>',updatedAt:'2025-01-01T00:00:00.000Z'},
      {id:'focus',title:'Focus',folder:'Work',html:'<h2>Give it your attention</h2><p>Do one thing beautifully.</p><p><a data-note-id="welcome">A calmer mind</a></p>',updatedAt:'2025-01-01T00:00:00.000Z'},
      {id:'morning',title:'A better morning',folder:'Personal',html:'<h2>Start with intention</h2><p>Water, a walk, one written page.</p><p><a data-note-id="welcome">A calmer mind</a></p>',updatedAt:'2025-01-01T00:00:00.000Z'}
    ]
  });
  const textColors=['#eb6577','#ed9555','#e7b852','#e2d767','#66c88d','#4bc7ba','#64b5f2','#9b8cf2','#e684bd','#a9b8c7'];
  const markerColors=['#653440','#624027','#615622','#505d32','#285944','#235b57','#294f6e','#453e77','#64385b','#50555e'];
  const inkLabels=['Red','Orange','Gold','Yellow','Green','Teal','Blue','Violet','Pink','Silver'];
  const allowed=new Set(['DIV','P','BR','B','STRONG','I','EM','U','S','H1','H2','H3','UL','OL','LI','BLOCKQUOTE','A','SPAN','FONT','CODE','HR','PRE','TABLE','THEAD','TBODY','TFOOT','TR','TD','TH','FIGURE','FIGCAPTION','IMG']);
  const safePaint=(value,palette)=>{
    const v=String(value||'').trim().toLowerCase();
    let hex=v;
    const rgb=/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:1|1\.0))?\s*\)$/.exec(v);
    if(rgb){const x=rgb.slice(1,4).map(Number);if(x.some(n=>n>255))return null;hex='#'+x.map(n=>n.toString(16).padStart(2,'0')).join('');}
    return palette.includes(hex)?hex:null;
  };
  function safeHtml(raw) {
    const doc=new DOMParser().parseFromString('<div>'+String(raw||'')+'</div>','text/html');
    function walk(node){
      if(node.nodeType===3)return esc(node.nodeValue);
      if(node.nodeType!==1)return '';
      if(node.hasAttribute('data-asset-controls')||node.hasAttribute('data-code-controls')||node.hasAttribute('data-resize-handle'))return '';
      if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','FORM','SVG','MATH','TEMPLATE','LINK','META','BUTTON','INPUT'].includes(node.tagName))return '';
      const children=Array.from(node.childNodes).map(walk).join('');
      if(!allowed.has(node.tagName))return children;
      const t=node.tagName.toLowerCase();
      if(t==='br'||t==='hr')return '<'+t+'>';
      if(t==='img'){
        const id=node.closest('figure[data-asset-id]')?.getAttribute('data-asset-id');
        if(!/^[a-f0-9-]{36}$/i.test(id||''))return '';
        return '<img data-asset-image="'+esc(id)+'" alt="'+esc(node.getAttribute('alt')||'Image')+'">';
      }
      let attrs='';
      if(t==='a'){
        const noteId=node.getAttribute('data-note-id');
        const href=node.getAttribute('href');
        if(noteId&&/^[\w.-]{1,120}$/.test(noteId))attrs=' data-note-id="'+esc(noteId)+'"';
        else if(href&&/^https?:\/\//i.test(href)){
          try{const u=new URL(href);attrs=' href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer"';}catch(e){}
        }
      }
      if(t==='p'&&node.getAttribute('data-checklist')==='1')attrs=' data-checklist="1"';
      if(t==='div'&&node.getAttribute('data-asset-gallery')==='1')attrs=' data-asset-gallery="1"';
      if(t==='figure'){
        const id=node.getAttribute('data-asset-id');
        if(!/^[a-f0-9-]{36}$/i.test(id||''))return '';
        const name=(node.getAttribute('data-name')||'attachment').slice(0,180);
        const mime=(node.getAttribute('data-mime')||'application/octet-stream').slice(0,100);
        const width=Math.max(120,Math.min(900,parseInt(node.getAttribute('data-width'),10)||240));
        const isImage=node.getAttribute('data-kind')==='image';
        attrs=' data-asset-id="'+esc(id)+'" data-name="'+esc(name)+'" data-mime="'+esc(mime)+
          '" data-kind="'+(isImage?'image':'file')+'" data-width="'+width+'" contenteditable="false"';
      }
      if(t==='pre'&&node.getAttribute('data-code-block')==='1'){
        const language=(node.getAttribute('data-language')||'text').toLowerCase();
        attrs=' data-code-block="1" data-language="'+esc(/^[a-z+#]{1,20}$/.test(language)?language:'text')+'"';
      }
      if(t==='code'&&node.closest('pre[data-code-block]'))attrs=' contenteditable="true" spellcheck="false"';
      if(t==='span'&&node.hasAttribute('data-token')&&node.closest('pre[data-code-block]')){
        const token=node.getAttribute('data-token');
        if(['keyword','string','comment','number','literal','function','type','property','operator','builtin','tag','variable'].includes(token))attrs=' data-token="'+token+'"';
      }
      if(t==='td'||t==='th'){
        const width=Math.max(60,Math.min(800,parseInt(node.getAttribute('data-col-width'),10)||120));
        const height=Math.max(28,Math.min(400,parseInt(node.getAttribute('data-row-height'),10)||38));
        attrs=' data-col-width="'+width+'" data-row-height="'+height+'" style="width:'+width+'px;height:'+height+'px"';
      }
      if(t==='table')attrs=' data-note-table="1"';
      if(['p','h1','h2','div'].includes(t)&&node.getAttribute('data-note-title')==='1')attrs+=' data-note-title="1"';
      if(t==='span'||t==='font'){
        const ink=safePaint(node.style?.color||node.getAttribute('color'),textColors);
        const mark=safePaint(node.style?.backgroundColor||node.getAttribute('bgcolor'),markerColors);
        const style=[ink?'color:'+ink:'',mark?'background-color:'+mark:''].filter(Boolean).join(';');
        if(style)attrs+=' style="'+style+'"';
      }
      if(t==='span'&&['0','1'].includes(node.getAttribute('data-checkbox'))){
        const checked=node.getAttribute('data-checkbox')==='1';
        attrs=' data-checkbox="'+(checked?'1':'0')+'" contenteditable="false" role="checkbox" tabindex="0" aria-label="Checklist item" aria-checked="'+checked+'"';
      }
      const safeTag=t==='font'?'span':t;
      return '<'+safeTag+attrs+'>'+children+'</'+safeTag+'>';
    }
    return Array.from(doc.body.firstElementChild?.childNodes||[]).map(walk).join('');
  }
  function oldMarkdownToHtml(source,lookup={}) {
    let out='',list=false;
    const inline=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g,'<em>$1</em>')
      .replace(/\[\[([^\]]+)\]\]/g,(_,t)=>{
        const id=lookup[t.trim().toLocaleLowerCase()];
        return id?'<a data-note-id="'+esc(id)+'">'+esc(t)+'</a>':'<span>'+esc(t)+'</span>';
      });
    String(source||'').split(/\r?\n/).forEach(line=>{
      const bullet=/^\s*[-*] (.*)$/.exec(line);
      if(bullet){if(!list){out+='<ul>';list=true;}out+='<li>'+inline(bullet[1])+'</li>';return;}
      if(list){out+='</ul>';list=false;}
      if(!line.trim()){out+='<p><br></p>';return;}
      if(/^#{1,3} /.test(line)){const h=Math.min(3,(line.match(/^#+/)||['#'])[0].length+1);out+='<h'+h+'>'+inline(line.replace(/^#+ /,''))+'</h'+h+'>';return;}
      if(/^> /.test(line)){out+='<blockquote>'+inline(line.slice(2))+'</blockquote>';return;}
      out+='<p>'+inline(line)+'</p>';
    });
    if(list)out+='</ul>';return out;
  }
  function normalize(x) {
    if(!x||!Array.isArray(x.notes))throw Error('Invalid backup');
    const lookup={};
    for(const n of x.notes){if(n?.title && typeof n.id==='string')lookup[String(n.title).trim().toLocaleLowerCase()]=n.id;}
    const folders=[...new Set([...(Array.isArray(x.folders)?x.folders:[]),...x.notes.map(n=>n?.folder)].filter(v=>typeof v==='string'&&v.length<100&&v!=='Inbox'))];
    const folderSet=new Set(folders);
    const parents={};
    if(x.folderParents&&typeof x.folderParents==='object'&&!Array.isArray(x.folderParents)){
      for(const child of folders){
        const parent=x.folderParents[child];
        if(typeof parent==='string'&&parent!==child&&folderSet.has(parent))parents[child]=parent;
      }
      // Invalid backups cannot create cyclic directory trees.
      for(const child of folders){
        const visited=new Set([child]);let parent=parents[child];
        while(parent){if(visited.has(parent)){delete parents[child];break;}visited.add(parent);parent=parents[parent];}
      }
    }
    const order=[...new Set([...(Array.isArray(x.folderOrder)?x.folderOrder:[]).filter(v=>typeof v==='string'&&folderSet.has(v)),...folders])];
    const notes=x.notes.filter(n=>n&&typeof n.id==='string').slice(0,15000).map(n=>({
      id:n.id,title:String(n.title||'Untitled').slice(0,400),
      folder:String(n.folder||'Inbox').slice(0,100),
      html:safeHtml(typeof n.html==='string'?n.html:oldMarkdownToHtml(n.body,lookup)),
      updatedAt:typeof n.updatedAt==='string'?n.updatedAt:stamp(),
      starred:!!n.starred,archived:!!n.archived,deleted:!!n.deleted,purged:!!n.purged
    }));
    const folderTrash={};
    if(x.folderTrash&&typeof x.folderTrash==='object'&&!Array.isArray(x.folderTrash)){
      for(const [name,value] of Object.entries(x.folderTrash)){
        if(folderSet.has(name)&&value&&typeof value==='object')
          folderTrash[name]={deleted:!!value.deleted,purged:!!value.purged,updatedAt:String(value.updatedAt||'').slice(0,50)};
      }
    }
    const noteIds=new Set(notes.map(n=>n.id)),noteOrder={};
    if(x.noteOrder&&typeof x.noteOrder==='object'&&!Array.isArray(x.noteOrder)){
      for(const [folder,values] of Object.entries(x.noteOrder)){
        if((folder==='Inbox'||folderSet.has(folder))&&Array.isArray(values))
          noteOrder[folder]=[...new Set(values.filter(id=>typeof id==='string'&&noteIds.has(id)))];
      }
    }
    return {version:3,updatedAt:typeof x.updatedAt==='string'?x.updatedAt:stamp(),
      foldersUpdatedAt:typeof x.foldersUpdatedAt==='string'?x.foldersUpdatedAt:(x.updatedAt||stamp()),
      organizationUpdatedAt:typeof x.organizationUpdatedAt==='string'?x.organizationUpdatedAt:(x.foldersUpdatedAt||x.updatedAt||stamp()),
      folders,folderParents:parents,folderOrder:order,noteOrder,folderTrash,notes
    };
  }
  let state;
  let pristine=!localStorage.getItem(STORE);
  try{state=localStorage.getItem(STORE)?normalize(JSON.parse(localStorage.getItem(STORE))):normalize(seeded());}
  catch(e){console.warn('Local notes backup issue',e);state=normalize(seeded());}
  let ui;
  try{ui=JSON.parse(localStorage.getItem(VIEW)||'{}')||{};}catch(e){ui={};}
  const folderKey=folder=>'folder:'+folder;
  const isFolderTab=id=>typeof id==='string'&&id.startsWith('folder:');
  const tabExists=id=>isFolderTab(id)?(id==='folder:Inbox'||state.folders.includes(id.slice(7))):!!state.notes.find(n=>n.id===id&&!n.purged);
  let tabs=(Array.isArray(ui.tabs)?ui.tabs:[]).filter(tabExists);
  let selected=state.notes.some(n=>n.id===ui.selected&&!n.purged)?ui.selected:(state.notes.find(n=>!n.deleted&&!n.archived)||state.notes[0])?.id||null;
  let activeTab=tabExists(ui.activeTab)?ui.activeTab:selected;
  if(activeTab&&!tabs.includes(activeTab))tabs.push(activeTab);
  let filter='all',search='',theme=['dark','light','midnight','sepia','nord','forest','rose','solarized'].includes(localStorage.getItem(THEME))?localStorage.getItem(THEME):'dark';
  let isEditing=false,cloudReady=false,ownerActive=false;
  const sidebarUpgradeKey='mxnotes.ui.organized-2026-10';
  let notesCollapsed=!!ui.notesCollapsed;
  if(localStorage.getItem(sidebarUpgradeKey)!=='1')localStorage.setItem(sidebarUpgradeKey,'1');
  let collapsedGroups=new Set(Array.isArray(ui.collapsedGroups)?ui.collapsedGroups:[]);
  let expandedNotes=new Set(Array.isArray(ui.expandedNotes)?ui.expandedNotes:[]);
  let showAllGroups=new Set(Array.isArray(ui.showAllGroups)?ui.showAllGroups:[]);
  // Pinned navigation is separate from the persisted notes and folder catalog.
  let pinnedFolders=Array.isArray(ui.pinnedFolders)?ui.pinnedFolders.filter(f=>state.folders.includes(f)):[];
  // Previous releases auto-pinned every folder. Switch once to explicit-only
  // pins without touching saved folders, notes or D1 workspace data.
  const EXPLICIT_PINS_KEY='mxnotes.pins.explicit.20261011';
  if(!localStorage.getItem(EXPLICIT_PINS_KEY)){pinnedFolders=[];localStorage.setItem(EXPLICIT_PINS_KEY,'1');}
  let collapsedPinnedFolders=new Set(Array.isArray(ui.collapsedPinnedFolders)?ui.collapsedPinnedFolders:[]);
  let draggingFolder=null,draggedItem=null,dragTarget=null,dragHoverTimer=null;
  const compactLayout=window.matchMedia('(max-width:1100px), (any-pointer:coarse) and (max-width:1500px)');
  const isIosLayout=()=>compactLayout.matches;
  const validNavigationFolder=folder=>['all','star','trash','Inbox'].includes(folder)||state.folders.includes(folder);
  let iosFolder=validNavigationFolder(ui.iosFolder)?ui.iosFolder:'Inbox';
  let iosScreen=['folders','list','editor'].includes(ui.iosScreen)?ui.iosScreen:'folders';
  if(iosScreen==='editor'&&(!tabExists(ui.activeTab)||isFolderTab(ui.activeTab)))iosScreen='list';
  let iosEditMode=false,iosSearchTerm=typeof ui.iosSearchTerm==='string'?ui.iosSearchTerm:'';
  let renderedTab=null;
  let wideEditor=ui.wideEditor===true;
  let scrollSnapshot=ui.scrollSnapshot;
  let desktopFolder=(typeof ui.desktopFolder==='string'&&(ui.desktopFolder==='all'||ui.desktopFolder==='star'||ui.desktopFolder==='trash'||ui.desktopFolder==='Inbox'||state.folders.includes(ui.desktopFolder)))?ui.desktopFolder:'all',desktopSearch=typeof ui.desktopSearch==='string'?ui.desktopSearch:'';
  let iosExpanded=new Set(Array.isArray(ui.iosExpanded)?ui.iosExpanded:[]);
  let autoCorrect=localStorage.getItem(AUTOCORRECT)!=='off';
  let lastClosedTab=typeof ui.lastClosedTab==='string'?ui.lastClosedTab:null;
  const fontChoices=['system','obsidian','arial','calibri','reading','times','courier','mono','cairo','naskh'];
  let writingFont=fontChoices.includes(localStorage.getItem(FONT))?localStorage.getItem(FONT):'system';
  let writingSize=Math.max(12,Math.min(28,Number(localStorage.getItem(FONT_SIZE))||17));
  let cloudStatus='Saved on this device',syncTimer=null,maxSyncTimer=null,syncing=false,requestedSync=false,dirty=false,revision=0,lastConfirmed=null;
  try{lastConfirmed=JSON.parse(localStorage.getItem(VERIFIED)||'null');}catch(e){}
  let pendingDialog=null,savedSelection=null,menuContext=null,toastTimer=null,longTimer=null,uiRenderTimer=null,skipClickUntil=0;
  const current=()=>state.notes.find(n=>n.id===selected)||null;
  // The Archive navigation is retired; all non-trashed notes remain accessible.
  const visible=()=>state.notes.filter(n=>!n.deleted&&!n.purged&&!folderTrashed(n.folder));
  const findNote=id=>state.notes.find(n=>n.id===id);
  const folderLabel=name=>name==='Inbox'?'Notes':name;
  const folderTrashed=name=>{
    const visited=new Set();
    for(let p=name;p&&!visited.has(p);p=state.folderParents?.[p]){
      visited.add(p);
      if(state.folderTrash?.[p]?.deleted)return true;
    }
    return false;
  };
  const folderParent=name=>state.folderParents?.[name]||null;
  const folderChildren=parent=>(state.folderOrder||state.folders).filter(f=>state.folders.includes(f)&&!folderTrashed(f)&&folderParent(f)===parent);
  const folderDescends=(name,ancestor)=>{
    for(let p=folderParent(name),seen=new Set();p&&!seen.has(p);p=folderParent(p)){
      if(p===ancestor)return true;
      seen.add(p);
    }
    return false;
  };
  function folderLabelPath(folder){
    let output=[folderLabel(folder)],seen=new Set([folder]);
    for(let p=folderParent(folder);p&&!seen.has(p);p=folderParent(p)){output.unshift(p);seen.add(p);}
    return output.join(' / ');
  }
  function sortFolderNotes(notes,folder){
    const custom=state.noteOrder?.[folder]||[];
    const lookup=new Map(custom.map((id,i)=>[id,i]));
    return [...notes].sort((a,b)=>{
      const ai=lookup.get(a.id),bi=lookup.get(b.id);
      if(ai!==undefined&&bi!==undefined)return ai-bi;
      if(ai!==undefined)return -1;if(bi!==undefined)return 1;
      return Date.parse(b.updatedAt)-Date.parse(a.updatedAt);
    });
  }
  function markOrganizationChanged(){
    state.organizationUpdatedAt=stamp();state.foldersUpdatedAt=state.organizationUpdatedAt;persist();
  }

  const timeAgo=date=>{
    const seconds=Math.max(0,Math.floor((Date.now()-Date.parse(date||stamp()))/1000));
    if(seconds<45)return 'just now';if(seconds<3600)return Math.floor(seconds/60)+'m ago';
    if(seconds<86400)return Math.floor(seconds/3600)+'h ago';return new Date(date).toLocaleDateString();
  };
  const plain=html=>{
    const d=document.createElement('div');d.innerHTML=safeHtml(html);
    for(const block of d.querySelectorAll('br,p,div,h1,h2,h3,li,blockquote,pre,td,th'))block.after('\n');
    return d.textContent.trim();
  };
  const textCache=new WeakMap();
  function noteText(note){
    const previous=textCache.get(note);
    if(previous&&previous.html===note.html)return previous.text;
    const text=plain(note.html||'');
    textCache.set(note,{html:note.html,text});
    return text;
  }
  const linkIds=n=>n?[...new Set(Array.from((()=>{const div=document.createElement('div');div.innerHTML=safeHtml(n.html);return div;})().querySelectorAll('a[data-note-id]')).map(a=>a.dataset.noteId).filter(id=>findNote(id)&&!findNote(id).deleted))]:[];
  const backlinks=n=>n?visible().filter(other=>other.id!==n.id&&linkIds(other).includes(n.id)):[];
  function saveUi(){localStorage.setItem(VIEW,JSON.stringify({tabs,selected,activeTab,notesCollapsed,collapsedGroups:[...collapsedGroups],expandedNotes:[...expandedNotes],showAllGroups:[...showAllGroups],pinnedFolders,collapsedPinnedFolders:[...collapsedPinnedFolders],iosExpanded:[...iosExpanded],desktopFolder,desktopSearch,iosFolder,iosScreen,iosSearchTerm,scrollSnapshot,wideEditor,lastClosedTab}));}
  function persist(remote=true){
    pristine=false;
    state.updatedAt=stamp();
    try{localStorage.setItem(STORE,JSON.stringify(state));}
    catch(e){showToast('Storage is full. Export a backup from Settings.');return;}
    if(remote){dirty=true;scheduleSync();}
    updateCloudUI();
  }
  function showToast(message){
    const el=$('toast');el.textContent=message;el.classList.add('show');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800);
  }
  const webFontFamilies={
    obsidian:'Inter:wght@400;500;600;700',
    mono:'IBM+Plex+Mono:wght@400;500;600',
    cairo:'Cairo:wght@400;500;600;700',
    naskh:'Noto+Naskh+Arabic:wght@400;500;600'
  };
  function loadWritingFont(font){
    const family=webFontFamilies[font];
    if(!family||document.getElementById('font-'+font))return;
    const link=document.createElement('link');
    link.id='font-'+font;link.rel='stylesheet';
    link.href='https://fonts.googleapis.com/css2?family='+family+'&display=swap';
    document.head.append(link);
  }
  function applyTheme(){
    loadWritingFont(writingFont);
    document.documentElement.dataset.theme=theme;
    $('theme-toggle').innerHTML=icon(['light','sepia'].includes(theme)?'moon':'sun');
    const lightTheme=['light','sepia'].includes(theme);
    const themeToggle=$('theme-toggle');
    themeToggle.title=lightTheme?'Switch to dark theme':'Switch to light theme';
    themeToggle.setAttribute('aria-label',themeToggle.title);
    themeToggle.setAttribute('aria-pressed',String(lightTheme));
    $('theme-mode').textContent=theme[0].toUpperCase()+theme.slice(1);
    document.querySelectorAll('[data-pick-theme]').forEach(button=>{
      const active=button.dataset.pickTheme===theme;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    document.documentElement.dataset.writingFont=writingFont;
    $('writing-font').value=writingFont;
    document.documentElement.style.setProperty('--editor-font-size',writingSize+'px');
    $('font-size-label').textContent=writingSize;
    $('auto-correct').checked=autoCorrect;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=({light:'#f8fafb',sepia:'#f4ead7',midnight:'#101b2b',nord:'#2e3440',forest:'#162b25',rose:'#30242e',solarized:'#002b36'})[theme]||'#101214';
  }
  function setTheme(next){if(!['dark','light','midnight','sepia','nord','forest','rose','solarized'].includes(next))return;theme=next;localStorage.setItem(THEME,theme);applyTheme();showToast(theme[0].toUpperCase()+theme.slice(1)+' theme');}
  function toggleTheme(){setTheme(['light','sepia'].includes(theme)?'dark':'light');}
  function changeFontSize(delta){writingSize=Math.max(12,Math.min(28,writingSize+delta));localStorage.setItem(FONT_SIZE,String(writingSize));applyTheme();}
  function noteTabs(){
    const wrapper=$('open-tabs');
    wrapper.innerHTML=tabs.filter(tabExists).map(id=>{
      const folder=isFolderTab(id),n=folder?null:findNote(id);
      const name=folder?folderLabel(id.slice(7)):n?.title||'Untitled';
      return '<div class="note-tab '+(id===activeTab?'active':'')+'" role="tab" aria-selected="'+(id===activeTab)+'" data-tab="'+esc(id)+'">'+icon(folder?'folder':'file')+
        '<span class="note-tab-title" dir="auto">'+esc(name)+'</span><button class="tab-close" data-close-tab="'+esc(id)+'" title="Close tab" aria-label="Close '+esc(name)+'">'+icon('x')+'</button></div>';
    }).join('');
    wrapper.querySelector('.note-tab.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function openTab(id){
    if(isFolderTab(id)){openFolder(id.slice(7));return;}
    openNote(id);
  }
  function openFolder(folder){
    if(folder!=='Inbox'&&!state.folders.includes(folder))return;
    if(isIosLayout()){iosFolder=folder;iosScreen='list';}
    else{
      if(isEditing)commitEditor();
      desktopFolder=folder;desktopSearch='';$('desktop-note-search').value='';
      const notes=visible().filter(n=>n.folder===folder).sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
      if(notes.length){openNote(notes[0].id);return;}
      activeTab=folderKey(folder);saveUi();renderAll();closePanels();return;
    }
    if(isEditing)commitEditor();
    const id=folderKey(folder);
    if(!tabs.includes(id))tabs.push(id);
    activeTab=id;filter='folder:'+folder;search='';$('search').value='';
    saveUi();renderAll();closePanels();
  }
  function openNote(id){
    if(!findNote(id))return;
    if(isIosLayout()){iosFolder=iosScreen==='folders'?findNote(id).folder:iosFolder;iosScreen='editor';}
    else if(desktopFolder!=='all'&&desktopFolder!=='star'&&desktopFolder!=='trash'&&findNote(id).folder!==desktopFolder){desktopFolder=findNote(id).folder;}
    if(isEditing)commitEditor();
    selected=id;activeTab=id;
    if(!tabs.includes(id))tabs.push(id);
    saveUi();renderAll();closePanels();
  }
  function closeTab(id){
    const i=tabs.indexOf(id);if(i<0)return;
    lastClosedTab=id;tabs.splice(i,1);
    if(activeTab===id){
      activeTab=tabs[Math.min(i,tabs.length-1)]||visible()[0]?.id||null;
      if(activeTab&&!tabs.includes(activeTab))tabs.push(activeTab);
      if(activeTab&&!isFolderTab(activeTab))selected=activeTab;
    }
    saveUi();renderAll();
  }
  function freshFolderName(){
    const existing=new Set(state.folders.map(f=>f.toLocaleLowerCase()));
    let n=1,name='New Folder';
    while(existing.has(name.toLocaleLowerCase()))name='New Folder '+(++n);
    return name;
  }
  function createFolder(parent=null){
    const name=freshFolderName();
    state.folders.push(name);
    state.folderOrder=[...state.folderOrder,name];
    if(parent&&state.folders.includes(parent)&&!folderTrashed(parent)){
      state.folderParents={...state.folderParents,[name]:parent};
      collapsedGroups.delete(parent);collapsedPinnedFolders.delete(parent);
    }
    markOrganizationChanged();saveUi();
    if(isIosLayout()){
      iosScreen='folders';
      if(parent)iosExpanded.add(parent);
      renderIos();
    }else openFolder(name);
    return name;
  }
  function newNote(folder){
    const location=isIosLayout()?(iosScreen==='folders'?'Inbox':iosFolder):desktopFolder;
    folder=folder??location;
    if(folder!=='Inbox'&&(!state.folders.includes(folder)||folderTrashed(folder)))folder='Inbox';
    desktopSearch='';$('desktop-note-search').value='';
    iosSearchTerm='';$('ios-search').value='';
    if(isIosLayout()){
      if(iosScreen!=='list'||iosFolder!=='all')iosFolder=folder;
      iosScreen='editor';
    }
    else if(desktopFolder!=='all')desktopFolder=folder;
    commitEditor();
    const n={id:uuid(),title:'Untitled',folder,html:'',updatedAt:stamp(),starred:false,archived:false,deleted:false};
    state.notes.push(n);selected=n.id;activeTab=n.id;if(!tabs.includes(n.id))tabs.push(n.id);filter='all';search='';$('search').value='';
    persist();saveUi();renderAll();closePanels();focusNoteHeading();
  }
  function touchNote(n){n.updatedAt=stamp();persist();renderSidebar();noteTabs();updateSummary();}
  function closePanels(){
    $('sidebar').classList.remove('open');$('overlay').hidden=true;
    hideContext();hideStyleMenu();hidePaintMenu();
  }
  function openSidebar(searchFocus=false){
    if(isIosLayout()){
      iosScreen='list';
      renderIos();if(searchFocus)setTimeout(()=>$('ios-search').focus(),50);
      return;
    }
    if(innerWidth<761){$('sidebar').classList.add('open');$('overlay').hidden=false;}
    if(searchFocus)$('desktop-note-search').focus();
  }
  function renderSidebar(){
    pinnedFolders=pinnedFolders.filter(f=>state.folders.includes(f));
    const sortedPins=pinnedFolders.filter(name=>!folderTrashed(name));
    const live=visible(),pinSet=new Set(sortedPins),parent=name=>folderParent(name);
    const sortedFolders=state.folderOrder.filter(name=>state.folders.includes(name)&&!folderTrashed(name));
    const renderPinned=(folder,depth=0,seen=new Set())=>{
      if(seen.has(folder)||depth>12)return '';
      const visited=new Set(seen);visited.add(folder);
      const children=sortedPins.filter(f=>pinSet.has(f)&&parent(f)===folder);
      const isCollapsed=collapsedPinnedFolders.has(folder);
      return '<div class="folder-tree-node" data-tree-folder="'+esc(folder)+'" style="--folder-depth:'+depth+'">'+
        '<div class="pinned-folder-row '+(activeTab===folderKey(folder)?'active':'')+'" data-drag-folder="'+esc(folder)+'" draggable="true" title="Drag to nest or reorder">'+
          '<span class="folder-drag-handle" title="Move folder" aria-hidden="true">⠿</span>'+
          (children.length?'<button class="folder-twisty '+(isCollapsed?'collapsed':'')+'" data-toggle-pin="'+esc(folder)+'" aria-expanded="'+(!isCollapsed)+'" title="Expand folder">'+icon('chevron')+'</button>':'<span class="folder-twisty-placeholder"></span>')+
          '<button class="folder-item '+(activeTab===folderKey(folder)?'active':'')+'" data-folder="'+esc(folder)+'" title="Open folder">'+icon('folder')+'<span class="folder-name" dir="auto">'+esc(folder)+'</span><span class="count">'+live.filter(n=>n.folder===folder).length+'</span></button>'+
          '<button class="folder-rename-btn" data-rename-folder="'+esc(folder)+'" title="Rename folder" aria-label="Rename '+esc(folder)+'">'+icon('edit')+'</button>'+
        '</div>'+
        (children.length&&!isCollapsed?'<div class="folder-tree-children">'+children.map(c=>renderPinned(c,depth+1,visited)).join('')+'</div>':'')+
      '</div>';
    };
    const pinnedRoots=sortedPins.filter(f=>pinSet.has(f)&&!pinSet.has(parent(f)));
    $('folder-list').innerHTML=pinnedRoots.map(f=>renderPinned(f)).join('');
    const quick=[['all','All Notes','file',live.length],['star','Favorites','star',live.filter(n=>n.starred).length]];
    const trashFolders=state.folders.filter(f=>state.folderTrash?.[f]?.deleted&&!state.folderTrash?.[f]?.purged);
    $('trash-count').textContent=(state.notes.filter(n=>n.deleted&&!n.purged).length+trashFolders.length)||'';
    const activeFolder=isIosLayout()?filter:desktopFolder;
    $('quick-links').innerHTML=quick.map(([id,title,ico,count])=>'<button class="quick-link '+(activeFolder===id?'active':'')+'" data-filter="'+id+'">'+icon(ico)+
      '<span>'+esc(title)+'</span>'+(count?'<span class="count">'+count+'</span>':'')+'</button>').join('');
    // Keep the Notes tree complete while navigating folder tabs or All Notes.
    let notes=filter==='trash'?state.notes.filter(n=>n.deleted&&!n.purged):filter==='star'?live.filter(n=>n.starred):live;
    if(search.trim()){
      const q=search.toLocaleLowerCase();
      notes=state.notes.filter(n=>!n.deleted&&!n.purged&&(n.title+' '+noteText(n)).toLocaleLowerCase().includes(q));
    }
    $('notes-total').textContent=notes.length;
    $('toggle-notes-list').setAttribute('aria-expanded',String(!notesCollapsed));
    $('toggle-notes-list').classList.toggle('collapsed',notesCollapsed);
    if(notesCollapsed){$('note-list').innerHTML='';return;}
    const renderNote=n=>'<div class="note-row" data-drag-note="'+esc(n.id)+'" draggable="true" title="Drag into a folder or between notes"><button class="note-item '+(n.id===selected?'active':'')+'" data-note-id="'+esc(n.id)+'" title="Open note · drag to move">'+icon('file')+
      '<span class="note-name" dir="auto">'+esc(n.title)+'</span>'+(n.starred?'<span class="note-star">★</span>':'')+'</button></div>';
    const groupMap=new Map();
    for(const n of notes){const folder=n.folder||'Inbox';if(!groupMap.has(folder))groupMap.set(folder,[]);groupMap.get(folder).push(n);}
    const groupFolders=['Inbox',...sortedFolders];
    const folderSet=new Set(groupFolders);
    const renderGroup=(folder,depth=0,seen=new Set())=>{
      if(seen.has(folder)||depth>12)return '';
      const visited=new Set(seen);visited.add(folder);
      const items=sortFolderNotes(groupMap.get(folder)||[],folder);
      const folded=collapsedGroups.has(folder);
      const children=groupFolders.filter(f=>f!=='Inbox'&&
      ((folder==='Inbox'&&!folderSet.has(parent(f)))||parent(f)===folder));
      return '<section class="note-group" data-note-group="'+esc(folder)+'" style="--group-depth:'+depth+'">'+
        (folder==='Inbox'?'':'<button class="note-group-toggle '+(folded?'collapsed':'')+' '+(!isIosLayout()&&desktopFolder===folder?'desktop-folder-current':'')+'" data-group-toggle="'+esc(folder)+'" data-drop-folder="'+esc(folder)+'" data-drag-folder="'+esc(folder)+'" draggable="true" aria-expanded="'+(!folded)+'" title="Drag to reorder or nest; drop notes here">'+icon('chevron')+
          '<span dir="auto">'+esc(folderLabel(folder))+'</span><span class="count">'+items.length+'</span></button>')+
        (folded&&folder!=='Inbox'?'':'<div class="note-group-items">'+items.slice(0,showAllGroups.has(folder)?items.length:6).map(renderNote).join('')+
           (items.length>6?'<button class="notes-show-more" data-show-group="'+esc(folder)+'">'+(showAllGroups.has(folder)?'Show fewer':'Show all '+items.length+' notes')+'</button>':'')+
           children.map(c=>renderGroup(c,depth+1,visited)).join('')+'</div>')+
      '</section>';
    };
    $('note-list').innerHTML=filter==='trash'?'<div class="trash-list-heading">Trash · '+(notes.length+trashFolders.length)+'</div>'+
      trashFolders.map(f=>'<button type="button" class="note-item" data-restore-folder="'+esc(f)+'">📁 '+esc(f)+' · Restore</button>').join('')+
      notes.map(renderNote).join(''):renderGroup('Inbox');
  }


  function desktopNotesFor(folder){
    let notes=folder==='trash'?state.notes.filter(n=>n.deleted&&!n.purged):visible();
    if(!desktopSearch.trim()){
      if(folder==='star')notes=notes.filter(n=>n.starred);
      else if(folder!=='all'&&folder!=='trash')notes=notes.filter(n=>n.folder===folder);
    }
    if(desktopSearch.trim()){
      const query=desktopSearch.trim().toLocaleLowerCase();
      notes=notes.filter(n=>(n.title+' '+noteText(n)).toLocaleLowerCase().includes(query));
    }
    return [...notes].sort((a,b)=>Date.parse(b.updatedAt||0)-Date.parse(a.updatedAt||0));
  }
  function renderDesktopNotes(){
    if(isIosLayout())return;
    if(desktopFolder!=='all'&&desktopFolder!=='star'&&desktopFolder!=='trash'&&desktopFolder!=='Inbox'&&!state.folders.includes(desktopFolder))desktopFolder='all';
    const notes=desktopNotesFor(desktopFolder);
    const trashFolders=desktopFolder==='trash'?state.folders.filter(f=>state.folderTrash?.[f]?.deleted&&!state.folderTrash?.[f]?.purged):[];
    document.body.dataset.desktopEmpty=String(!notes.length&&!trashFolders.length);
    $('desktop-folder-label').textContent=desktopSearch.trim()?'Search results':desktopFolder==='all'?'All Notes':desktopFolder==='star'?'Favorites':desktopFolder==='trash'?'Recently Deleted':folderLabel(desktopFolder);
    $('desktop-notes-items').innerHTML=trashFolders.map(f=>'<button class="desktop-note-card" data-restore-folder="'+esc(f)+'"><strong>📁 '+esc(f)+'</strong><span class="desktop-note-meta">Tap to restore folder</span></button>').join('')+
      (notes.length?notes.map(n=>
      '<button type="button" class="desktop-note-card '+(selected===n.id&&!isFolderTab(activeTab)?'selected':'')+'" data-desktop-note="'+esc(n.id)+'">'+
       '<strong dir="auto">'+esc(n.title||'Untitled')+'</strong>'+
       '<span class="desktop-note-meta"><time>'+esc(timeAgo(n.updatedAt))+'</time><span dir="auto">'+esc(iosNotePreview(n))+'</span></span>'+
      '</button>').join(''):'');
  }
  function selectDesktopFolder(folder){
    if(isIosLayout())return;
    if(folder!=='all'&&folder!=='star'&&folder!=='trash'&&folder!=='Inbox'&&!state.folders.includes(folder))return;
    if(isEditing)commitEditor();
    desktopFolder=folder;desktopSearch='';$('desktop-note-search').value='';
    const notes=desktopNotesFor(folder);
    if(notes.length){openNote(notes[0].id);}
    else{
      if(folder==='Inbox'||state.folders.includes(folder))activeTab=folderKey(folder);
      else activeTab=null;
      saveUi();renderAll();
    }
  }
  function iosFolderRow(name,counts,depth=0,seen=new Set()){
    if(seen.has(name)||depth>11)return '';
    const visited=new Set(seen);visited.add(name);
    const children=folderChildren(name);
    const expanded=iosExpanded.has(name);
    const label=folderLabel(name);
    const childMarkup=children.length&&expanded?'<div class="ios-subfolders">'+children.map(c=>iosFolderRow(c,counts,depth+1,visited)).join('')+'</div>':'';
    return '<div class="ios-folder-entry" data-ios-tree="'+esc(name)+'">'+
      '<div class="ios-folder-line '+(iosFolder===name&&iosScreen!=='folders'?'ios-current':'')+'" style="--ios-indent:'+depth+'">'+
        '<button type="button" class="ios-folder-open" data-ios-open="'+esc(name)+'" aria-label="Open '+esc(label)+'">'+icon('folder')+
          '<span class="ios-folder-name" dir="auto">'+esc(label)+'</span><span class="ios-folder-count">'+(counts.get(name)||0)+'</span>'+
          '<span class="ios-arrow">'+icon('chevron')+'</span></button>'+
        (children.length?'<button type="button" class="ios-expand '+(expanded?'is-expanded':'')+'" data-ios-expand="'+esc(name)+'" aria-label="'+(expanded?'Collapse ':'Expand ')+esc(label)+'" aria-expanded="'+expanded+'">'+icon('chevron')+'</button>':'')+
        (iosEditMode&&name!=='Inbox'?'<div class="ios-folder-tools">'+
          '<button type="button" data-ios-up="'+esc(name)+'" aria-label="Move '+esc(label)+' up">↑</button>'+
          '<button type="button" data-ios-down="'+esc(name)+'" aria-label="Move '+esc(label)+' down">↓</button>'+
          '<button type="button" data-ios-menu="'+esc(name)+'" aria-label="More '+esc(label)+' options">···</button></div>':'')+
      '</div>'+childMarkup+'</div>';
  }
  function iosNotesFor(folder){
    const notes=folder==='trash'?state.notes.filter(n=>n.deleted&&!n.purged):visible();
    let result=folder==='all'?notes:folder==='star'?notes.filter(n=>n.starred):
      folder==='trash'?notes:notes.filter(n=>n.folder===folder);
    if(iosSearchTerm.trim()){
      const query=iosSearchTerm.trim().toLocaleLowerCase();
      result=result.filter(n=>(n.title+' '+noteText(n)).toLocaleLowerCase().includes(query));
    }
    return [...result].sort((a,b)=>Date.parse(b.updatedAt||0)-Date.parse(a.updatedAt||0));
  }
  function iosNotePreview(n){
    const content=noteText(n).replace(/\s+/gu,' ').trim();
    let preview=content;
    if(n.title&&preview.toLocaleLowerCase().startsWith(n.title.toLocaleLowerCase()))
      preview=preview.slice(n.title.length).trim();
    return preview.slice(0,120)||'No additional text';
  }
  const noteDateFormat=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
  function iosDateGroup(n){
    const dayNumber=date=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
    const days=dayNumber(new Date())-dayNumber(new Date(n.updatedAt));
    return days<=0?'Today':days===1?'Yesterday':days<=7?'Previous 7 Days':days<=30?'Previous 30 Days':'Older';
  }
  function renderRecentNotes(){
    const section=$('ios-recent-notes');
    const notes=visible().filter(note=>note.title!=='Untitled'||noteText(note).trim())
      .sort((first,second)=>Date.parse(second.updatedAt)-Date.parse(first.updatedAt)).slice(0,3);
    section.hidden=iosEditMode||!notes.length;
    section.innerHTML=section.hidden?'':'<h2>Recent Notes</h2><div class="ios-folder-group">'+
      notes.map(note=>'<button type="button" class="ios-recent-note" data-recent-note="'+esc(note.id)+'">'+
        icon('file')+'<span dir="auto">'+esc(note.title||'Untitled')+'</span><time>'+esc(timeAgo(note.updatedAt))+'</time>'+icon('chevron')+'</button>').join('')+'</div>';
  }
  function renderIosFolders(){
    const live=visible(),counts=new Map();
    let starred=0;
    for(const note of live){
      counts.set(note.folder,(counts.get(note.folder)||0)+1);
      if(note.starred)starred++;
    }
    const trashed=state.notes.filter(note=>note.deleted&&!note.purged).length;
    $('ios-edit-folders').textContent=iosEditMode?'Done':'Edit';
    $('ios-edit-folders').setAttribute('aria-pressed',String(iosEditMode));
    const rootOpen='<div class="ios-folder-entry"><div class="ios-folder-line '+(iosFolder==='all'&&iosScreen!=='folders'?'ios-current':'')+'">'+
      '<button type="button" class="ios-folder-open" data-ios-open="all">'+icon('folder')+
      '<span class="ios-folder-name">All Notes</span><span class="ios-folder-count">'+live.length+'</span><span class="ios-arrow">'+icon('chevron')+'</span></button></div></div>';
    const inbox='<div class="ios-folder-entry"><div class="ios-folder-line '+(iosFolder==='Inbox'&&iosScreen!=='folders'?'ios-current':'')+'">'+
      '<button type="button" class="ios-folder-open" data-ios-open="Inbox">'+icon('folder')+
      '<span class="ios-folder-name">Notes</span><span class="ios-folder-count">'+(counts.get('Inbox')||0)+'</span><span class="ios-arrow">'+icon('chevron')+'</span></button></div></div>';
    const roots=folderChildren(null);
    const shortcuts=[['star','star','Favorites'],['trash','trash','Recently Deleted']].map(([key,symbol,label])=>
      '<div class="ios-folder-entry"><div class="ios-folder-line '+(iosFolder===key&&iosScreen!=='folders'?'ios-current':'')+'">'+
      '<button type="button" class="ios-folder-open" data-ios-open="'+key+'">'+icon(symbol)+
      '<span class="ios-folder-name">'+label+'</span><span class="ios-folder-count">'+(key==='star'?starred:trashed)+'</span><span class="ios-arrow">'+icon('chevron')+'</span></button></div></div>');
    $('ios-folder-groups').innerHTML=rootOpen+inbox+shortcuts[0]+roots.map(name=>iosFolderRow(name,counts)).join('')+shortcuts[1];
    const pinned=pinnedFolders.filter(f=>state.folders.includes(f)&&!folderTrashed(f));
    $('ios-pinned-section').hidden=!pinned.length;
    $('ios-pinned-section').innerHTML=pinned.length?
      '<h2>Pinned Folders</h2><div class="ios-folder-group">'+pinned.map(name=>iosFolderRow(name,counts)).join('')+'</div>':'';
  }
  function renderIos(){
    const active=isIosLayout();
    document.body.dataset.iosLayout=active?'true':'false';
    document.body.dataset.iosScreen=iosScreen;
    $('ios-folders-screen').hidden=!active||(iosScreen!=='folders'&&window.innerWidth<761);
    $('ios-notes-screen').hidden=!active||(iosScreen==='editor')||(window.innerWidth<761&&iosScreen!=='list');
    $('ios-bottom-dock').hidden=!active||iosScreen==='editor';
    if(!active)return;
    if(!$('ios-folders-screen').hidden){renderIosFolders();renderRecentNotes();}
    if($('ios-notes-screen').hidden)return;
    const folder=iosFolder,notes=iosNotesFor(folder);
    const title=folder==='all'?'All Notes':folder==='star'?'Favorites':folder==='trash'?'Recently Deleted':folderLabel(folder);
    $('ios-list-title').textContent=iosSearchTerm?'Search':title;
    $('ios-list-count').textContent=notes.length+' '+(notes.length===1?'Note':'Notes');
    const sections=new Map();
    for(const n of notes){
      const section=iosDateGroup(n);if(!sections.has(section))sections.set(section,[]);
      sections.get(section).push(n);
    }
    const dateLabel=date=>{
      const d=new Date(date||Date.now());
      return Number.isNaN(d.getTime())?'':noteDateFormat.format(d);
    };
    const trashFolders=folder==='trash'?state.folders.filter(f=>state.folderTrash?.[f]?.deleted&&!state.folderTrash?.[f]?.purged):[];
    $('ios-notes-groups').innerHTML=(trashFolders.length?'<div class="ios-note-card">'+trashFolders.map(f=>
      '<button type="button" class="ios-note-row" data-restore-folder="'+esc(f)+'"><strong>📁 '+esc(f)+'</strong><span class="ios-note-details">Tap to restore folder</span></button>').join('')+'</div>':'')+
      (notes.length?[...sections].map(([label,items])=>
      '<section class="ios-date-section"><h2>'+label+'</h2><div class="ios-note-card">'+items.map(n=>
        '<button type="button" class="ios-note-row" data-ios-note="'+esc(n.id)+'">'+
        '<strong dir="auto">'+esc(n.title||'Untitled')+'</strong>'+
        '<span class="ios-note-details"><time>'+dateLabel(n.updatedAt)+'</time><span dir="auto">'+esc(iosNotePreview(n))+'</span></span></button>').join('')+
      '</div></section>').join(''):'');
  }
  function iosGoToFolder(folder){
    iosSearchTerm='';$('ios-search').value='';
    if(folder==='all'||folder==='star'||folder==='trash'){
      iosFolder=folder;iosScreen='list';renderIos();return;
    }
    if(folder==='Inbox'||state.folders.includes(folder)){
      iosFolder=folder;iosScreen='list';openFolder(folder);
    }
  }
  function updateSummary(){
    const n=current();if(!n){$('word-count').textContent='0 words';$('character-count').textContent='0 characters';return;}
    const text=noteText(n).trim(),words=text?text.split(/\s+/u).length:0;
    $('word-count').textContent=words.toLocaleString()+' words';
    $('character-count').textContent=text.length.toLocaleString()+' characters';
  }
  function renderFolderView(folder){
    const all=sortFolderNotes(visible().filter(n=>n.folder===folder),folder);
    const titled=all.filter(n=>n.title.trim().toLocaleLowerCase()!=='untitled');
    const drafts=all.filter(n=>n.title.trim().toLocaleLowerCase()==='untitled');
    const card=n=>'<button class="folder-note-card" data-folder-note="'+esc(n.id)+'"><span class="folder-card-icon">'+icon('file')+'</span><span class="folder-card-detail"><strong dir="auto">'+esc(n.title)+'</strong><small dir="auto">'+esc(noteText(n).trim().slice(0,100)||'Empty note')+'</small></span><time>'+esc(timeAgo(n.updatedAt))+'</time></button>';
    $('folder-view').innerHTML='<div class="folder-view-head"><div class="editor-eyebrow">FOLDER · '+all.length+' NOTES</div><h1 dir="auto">'+esc(folderLabel(folder))+'</h1><button class="folder-create" data-new-in-folder="'+esc(folder)+'">'+icon('plus')+' New note</button></div>'+
      (titled.length?'<div class="folder-view-list">'+titled.map(card).join('')+'</div>':'')+
      (drafts.length?'<details class="folder-drafts"><summary>'+icon('chevron')+' Untitled drafts <span>'+drafts.length+'</span></summary><div class="folder-view-list">'+drafts.map(card).join('')+'</div></details>':'')+
      (!all.length?'<div class="folder-empty">This folder is empty. Create a note to get started.</div>':'');
  }

  function editorMarkup(n){
    if(!n)return '';
    const markup=safeHtml(n.html||''),container=document.createElement('div');
    container.innerHTML=markup;
    const first=container.firstElementChild,title=(n.title||'').trim();
    if(first?.getAttribute('data-note-title')==='1')return markup;
    if(title&&title!=='Untitled'){
      if(first&&['H1','H2','P','DIV'].includes(first.tagName)&&first.textContent.trim()===title){
        first.setAttribute('data-note-title','1');return container.innerHTML;
      }
      return '<h1 data-note-title="1">'+esc(title)+'</h1>'+markup;
    }
    if(first&&['H1','H2','P','DIV'].includes(first.tagName)){
      first.setAttribute('data-note-title','1');return container.innerHTML;
    }
    return '<h1 data-note-title="1"><br></h1>'+markup;
  }
  function editorFirstLine(){
    const editor=$('rich-editor'),first=editor.firstElementChild;
    const content=first?(first.innerText||first.textContent||''):(editor.innerText||'').split('\n')[0];
    return String(content).split(/\r?\n/u)[0].replace(/[\u00a0\u200b\u200c\u200d]/gu,' ').trim().slice(0,120)||'Untitled';
  }
  function syncEditorHeading(){
    const editor=$('rich-editor'),first=editor.firstElementChild;
    if(first&&['H1','H2','P','DIV'].includes(first.tagName))first.dataset.noteTitle='1';
    const n=current();if(!n)return;
    const name=editorFirstLine();
    if(n.title!==name){
      n.title=name;noteTabs();
      $('mobile-title').innerHTML=esc(name)+' '+icon('chevron');
    }
  }
  function focusNoteHeading(select=false){
    const editor=$('rich-editor'),heading=editor.querySelector('[data-note-title="1"]')||editor.firstElementChild;
    editor.focus({preventScroll:true});
    if(!heading)return;
    const selection=window.getSelection(),range=document.createRange();
    range.selectNodeContents(heading);range.collapse(false);
    selection.removeAllRanges();selection.addRange(range);
    if(select&&heading.textContent.trim()){range.selectNodeContents(heading);selection.removeAllRanges();selection.addRange(range);}
    saveSelection();
  }
  function updateWritingHints(){
    const editor=$('rich-editor'),title=editor.firstElementChild;
    editor.classList.toggle('needs-note-title',!!title&&!title.textContent.trim());
  }

  function applyEditorWidth(){
    document.body.classList.toggle('wide-editor',wideEditor);
    $('editor-width').setAttribute('aria-pressed',String(wideEditor));
  }

  function renderEditor(){
    flushEditorInput();
    const scroller=$('editor-scroll');
    const scrollTop=activeTab===renderedTab?scroller.scrollTop:0;
    renderedTab=activeTab;
    const isFolder=isFolderTab(activeTab);
    const n=current();
    const hasNote=!isFolder&&!!n&&activeTab===n.id;
    $('folder-view').hidden=!isFolder;
    $('editor-empty').hidden=hasNote||(isFolder&&isIosLayout());
    document.querySelector('.editor-content').hidden=!hasNote;
    document.body.classList.toggle('folder-tab-active',isFolder);
    if(isFolder){const name=activeTab.slice(7);renderFolderView(name);
      $('breadcrumb').textContent='Folders / '+folderLabel(name);
      $('mobile-title').innerHTML=esc(folderLabel(name))+' '+icon('chevron');
      if(!isIosLayout())$('folder-view').hidden=true;
      scroller.scrollTop=scrollTop;return;}
    $('note-title').disabled=!hasNote;
    $('rich-editor').contentEditable=hasNote?'true':'false';
    $('note-title').value=n?.title||'';
    $('rich-editor').innerHTML=editorMarkup(hasNote?n:null);
    updateWritingHints();
    hydrateAssets();highlightBlocks();
    $('mobile-title').innerHTML=esc(n?.title||'All notes')+' '+icon('chevron');
    $('breadcrumb').innerHTML=n?esc(folderLabel(n.folder))+' <span> / </span> '+esc(n.title):'Your notes';
    updateSummary();
    scroller.scrollTop=scrollTop;
  }
  function renderAll(){
    tabs=tabs.filter(tabExists);
    if(!tabExists(activeTab)){
      activeTab=tabs.at(-1)||visible()[0]?.id||null;
      if(activeTab&&!tabs.includes(activeTab))tabs.push(activeTab);
    }
    if(!state.notes.some(n=>n.id===selected&&!n.purged&&!folderTrashed(n.folder)))selected=visible()[0]?.id||null;
    if(activeTab&&!isFolderTab(activeTab))selected=activeTab;
    renderSidebar();noteTabs();renderEditor();updateCloudUI();renderIos();renderDesktopNotes();
  }
  function commitEditor(){
    flushEditorInput();
    const n=current();if(!n||activeTab!==n.id)return;
    syncEditorHeading();
    highlightBlocks();
    const html=safeHtml($('rich-editor').innerHTML);
    if(n.html!==html){n.html=html;n.updatedAt=stamp();persist();}
  }
  let pendingEditorNote=null,editorInputTimer=null;
  function flushEditorInput(){
    clearTimeout(editorInputTimer);
    editorInputTimer=null;
    const note=pendingEditorNote;
    pendingEditorNote=null;
    if(!note||!state.notes.includes(note)||note.purged)return;

    const editor=$('rich-editor'),first=editor.firstElementChild;
    if(first&&['H1','H2','P','DIV'].includes(first.tagName))first.dataset.noteTitle='1';
    const title=editorFirstLine(),html=safeHtml(editor.innerHTML);
    if(note.title!==title||note.html!==html){
      const titleChanged=note.title!==title;
      note.title=title;
      note.html=html;
      note.updatedAt=stamp();
      persist();
      if(titleChanged&&current()===note){
        noteTabs();
        $('mobile-title').innerHTML=esc(title)+' '+icon('chevron');
      }
    }
    if(current()===note)updateSummary();
  }
  function onEditorInput(){
    const note=current();if(!note)return;
    updateWritingHints();
    pendingEditorNote=note;
    if(editorInputTimer===null)editorInputTimer=setTimeout(flushEditorInput,180);
    clearTimeout(uiRenderTimer);
    uiRenderTimer=setTimeout(()=>{renderSidebar();renderDesktopNotes();renderIos();},350);
  }
  function onTitleInput(){
    const n=current();if(!n)return;
    n.title=$('note-title').value||'Untitled';touchNote(n);
    $('mobile-title').innerHTML=esc(n.title)+' '+icon('chevron');
    $('breadcrumb').innerHTML=esc(folderLabel(n.folder))+' <span> / </span> '+esc(n.title);
  }
  function saveSelection(){
    const sel=window.getSelection();
    if(sel?.rangeCount && $('rich-editor').contains(sel.anchorNode))savedSelection=sel.getRangeAt(0).cloneRange();
  }
  function restoreSelection(){
    if(!savedSelection)return;
    try{const sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedSelection);}catch(e){}
  }
  function moveCaretAfterCheckbox(block){
    if(!block)return;
    const checkbox=block.querySelector('[data-checkbox]');
    let tail=checkbox?.nextSibling;
    if(!tail||tail.nodeType!==3){tail=document.createTextNode('\u00a0');checkbox?.after(tail);}
    const range=document.createRange();
    range.setStart(tail,Math.min(tail.textContent.length,1));
    range.collapse(true);
    const selection=window.getSelection();
    selection.removeAllRanges();selection.addRange(range);
    $('rich-editor').focus({preventScroll:true});
    savedSelection=range.cloneRange();
  }
  function toggleCheckbox(checkbox){
    if(!checkbox)return;
    const next=checkbox.dataset.checkbox==='1'?'0':'1';
    checkbox.dataset.checkbox=next;
    checkbox.setAttribute('aria-checked',String(next==='1'));
    checkbox.textContent=next==='1'?'☑':'☐';
    onEditorInput();
  }
  function headingEnter(event){
    if(event.key!=='Enter'||event.shiftKey||event.ctrlKey||event.metaKey||event.isComposing)return false;
    const selection=window.getSelection();
    if(!selection?.rangeCount||!selection.isCollapsed)return false;
    const anchor=selection.anchorNode;
    const node=anchor?.nodeType===1?anchor:anchor?.parentElement;
    const heading=node?.closest('[data-note-title="1"]');
    if(!heading||heading!==$('rich-editor').firstElementChild)return false;
    event.preventDefault();
    const tail=selection.getRangeAt(0).cloneRange();
    tail.setEnd(heading,heading.childNodes.length);
    const rest=tail.extractContents(),line=document.createElement('p');
    if(rest.hasChildNodes())line.appendChild(rest);
    else line.appendChild(document.createElement('br'));
    heading.after(line);
    const caret=document.createRange();
    caret.setStart(line,0);caret.collapse(true);
    selection.removeAllRanges();selection.addRange(caret);
    savedSelection=caret.cloneRange();
    onEditorInput();return true;
  }
  function checklistEnter(event){
    if(event.key!=='Enter'||event.shiftKey||event.ctrlKey||event.metaKey)return;
    const selection=window.getSelection();
    const anchor=selection?.anchorNode;
    const root=anchor?.nodeType===1?anchor:anchor?.parentElement;
    const block=root?.closest('p[data-checklist="1"]');
    if(!block||!selection?.rangeCount)return;
    event.preventDefault();
    const range=selection.getRangeAt(0).cloneRange();
    if(!range.collapsed)range.deleteContents();
    const filled=block.textContent.replace(/[☐☑\u00a0\u200b]/gu,'').trim();
    if(!filled){
      const paragraph=document.createElement('p');
      paragraph.appendChild(document.createElement('br'));
      block.replaceWith(paragraph);
      const caret=document.createRange();caret.setStart(paragraph,0);caret.collapse(true);
      selection.removeAllRanges();selection.addRange(caret);savedSelection=caret.cloneRange();
    }else{
      const remaining=range.cloneRange();
      remaining.setEnd(block,block.childNodes.length);
      const suffix=remaining.extractContents();
      const next=document.createElement('p');next.dataset.checklist='1';
      next.innerHTML='<span data-checkbox="0" contenteditable="false" role="checkbox" aria-label="Checklist item" aria-checked="false" tabindex="0">☐</span>&nbsp;';
      next.appendChild(suffix);
      block.after(next);
      moveCaretAfterCheckbox(next);
    }
    onEditorInput();
  }
  function hideStyleMenu(){
    $('style-menu').hidden=true;
    $('style-picker').setAttribute('aria-expanded','false');
  }

  function positionWritingMenu(menu,trigger){
    const inset=8,gap=8;
    const rect=trigger.getBoundingClientRect();
    const above=Math.max(0,rect.top-gap-inset);
    const below=Math.max(0,innerHeight-rect.bottom-gap-inset);
    menu.style.maxHeight='';
    const opensUp=menu.offsetHeight<=above||above>=below;
    menu.style.maxHeight=(opensUp?above:below)+'px';
    const left=Math.min(rect.left,innerWidth-menu.offsetWidth-inset);
    menu.style.left=Math.max(inset,left)+'px';
    menu.style.top=(opensUp?rect.top-gap-menu.offsetHeight:rect.bottom+gap)+'px';
  }

  function hidePaintMenu(){
    const menu=$('paint-menu');
    if(menu)menu.hidden=true;
    $('text-color-picker')?.setAttribute('aria-expanded','false');
    $('highlight-picker')?.setAttribute('aria-expanded','false');
  }
  function openPaintMenu(kind,trigger){
    const menu=$('paint-menu'),same=!menu.hidden&&menu.dataset.kind===kind;
    hidePaintMenu();
    hideStyleMenu();
    if(same)return;
    menu.dataset.kind=kind;
    const ink=kind==='ink',colors=ink?textColors:markerColors;
    menu.innerHTML='<div class="paint-title">'+(ink?'Text color':'Highlight')+'</div><div class="paint-grid">'+
      colors.map((color,i)=>'<button type="button" class="paint-swatch" style="--swatch:'+color+'" data-paint-index="'+i+'" title="'+esc(inkLabels[i])+'" aria-label="'+esc(inkLabels[i])+' '+(ink?'text':'highlight')+'"><span></span></button>').join('')+
      '</div>'+(ink?'':'<button type="button" class="paint-clear" data-paint-clear="true">No highlight</button>');
    menu.hidden=false;trigger.setAttribute('aria-expanded','true');
    positionWritingMenu(menu,trigger);
  }

  // Real private R2 attachments. Blob URLs never persist to D1 HTML.
  const assetUrlCache=new Map(),assetInflight=new Map(),resizedFigures=new WeakSet();
  const ASSET_CLEANUP='mxnotes.assets.awaitingSafeDelete';
  let flushingAssets=false;
  function queueAssetCleanup(notes){
    let ids=[];try{ids=JSON.parse(localStorage.getItem(ASSET_CLEANUP)||'[]');}catch(e){}
    const queued=new Set(Array.isArray(ids)?ids:[]);
    for(const note of notes)for(const m of String(note.html||'').matchAll(/data-asset-id="([a-f0-9-]{36})"/gi))queued.add(m[1]);
    try{localStorage.setItem(ASSET_CLEANUP,JSON.stringify([...queued]));}catch(e){}
  }
  async function flushAssetCleanup(){
    if(flushingAssets||!ownerActive)return;
    flushingAssets=true;
    try{
      let ids=[];try{ids=JSON.parse(localStorage.getItem(ASSET_CLEANUP)||'[]');}catch(e){}
      if(!Array.isArray(ids)||!ids.length)return;
      const still=[];
      for(const id of ids.slice(0,100)){
        try{
          const response=await fetch('/api/attachment?id='+encodeURIComponent(id),{
            method:'DELETE',credentials:'same-origin'
          });
          if(!response.ok&&![404,409].includes(response.status))still.push(id);
        }catch(e){still.push(id);}
      }
      localStorage.setItem(ASSET_CLEANUP,JSON.stringify([...still,...ids.slice(100)]));
    }finally{flushingAssets=false;}
  }
  async function assetUrl(id){
    if(assetUrlCache.has(id))return assetUrlCache.get(id);
    if(assetInflight.has(id))return assetInflight.get(id);
    const promise=(async()=>{
      const response=await fetch('/api/attachment?id='+encodeURIComponent(id),{credentials:'same-origin'});
      if(!response.ok)throw Error((await response.json().catch(()=>null))?.error||'Could not load attachment');
      const url=URL.createObjectURL(await response.blob());assetUrlCache.set(id,url);return url;
    })();
    assetInflight.set(id,promise);
    try{return await promise;}finally{assetInflight.delete(id);}
  }
  function hydrateAssets(){
    const editor=$('rich-editor');
    for(const figure of editor.querySelectorAll('figure[data-asset-id]')){
      const id=figure.dataset.assetId,kind=figure.dataset.kind,width=Number(figure.dataset.width)||240;
      figure.style.width=Math.min(900,Math.max(120,width))+'px';
      if(kind==='image'){
        if(!resizedFigures.has(figure)&&typeof ResizeObserver==='function'){
          resizedFigures.add(figure);
          let initial=true;
          const observer=new ResizeObserver(entries=>{
            if(!figure.isConnected){observer.disconnect();return;}
            const width=Math.round(entries[0]?.contentRect?.width||0);
            if(initial){initial=false;return;}
            if(width>=120&&Math.abs((Number(figure.dataset.width)||240)-width)>4){
              figure.dataset.width=String(Math.min(900,width));
              clearTimeout(figure._saveWidthTimer);
              figure._saveWidthTimer=setTimeout(()=>onEditorInput(),300);
            }
          });
          observer.observe(figure);
        }
        const img=figure.querySelector('img[data-asset-image]');
        if(img&&!img.src.startsWith('blob:'))assetUrl(id).then(url=>{
          if(img.isConnected)img.src=url;
        }).catch(error=>{if(img.isConnected)img.alt='File unavailable';console.warn(error);});
      }
      if(!figure.querySelector('[data-asset-controls]')){
        const tools=document.createElement('div');tools.dataset.assetControls='true';
        tools.contentEditable='false';
        tools.innerHTML='<button type="button" data-asset-action="remove" aria-label="Remove attachment" title="Remove image">×</button>';
        figure.append(tools);
      }
      if(kind==='image'&&!figure.querySelector('[data-resize-handle]')){
        const grip=document.createElement('span');
        grip.dataset.resizeHandle='true';grip.className='asset-resize-grip';
        grip.contentEditable='false';grip.title='Drag corner to resize image';
        grip.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M10 19l9-9M15 19l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
        figure.append(grip);
      }
    }
    for(const code of editor.querySelectorAll('pre[data-code-block]>code')){
      code.spellcheck=false;code.contentEditable='true';
      const pre=code.closest('pre[data-code-block]');
      if(pre&&!pre.querySelector('[data-code-action="copy"]')){
        pre.querySelector('[data-code-controls]')?.remove();
        const tools=document.createElement('div');tools.dataset.codeControls='true';
        tools.contentEditable='false';
        tools.innerHTML='<button type="button" data-code-action="copy" aria-label="Copy code" title="Copy code"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8" y="3" width="12" height="14" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="M16 18v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span class="copy-feedback">Copy</span></button>'+
          '<button type="button" data-code-action="remove" aria-label="Remove code block" title="Remove code block"><span aria-hidden="true">×</span></button>';
        pre.append(tools);
      }
    }
  }
  function insertAtCursor(markup){
    const editor=$('rich-editor');
    editor.focus({preventScroll:true});restoreSelection();
    const selection=window.getSelection();
    if(!selection?.rangeCount||!editor.contains(selection.anchorNode)){
      editor.insertAdjacentHTML('beforeend',markup);
    }else document.execCommand('insertHTML',false,markup);
    hydrateAssets();onEditorInput();saveSelection();
  }
  async function uploadAttachment(file){
    if(!ownerActive){settingsOpen();$('auth-feedback').textContent='Unlock your cloud vault before uploading attachments.';throw Error('Unlock cloud first');}
    if(file.size>15*1024*1024)throw Error(file.name+': 15 MB limit per file');
    const response=await fetch('/api/attachment',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':file.type||'application/octet-stream',
        'X-Attachment-Name':encodeURIComponent(file.name)},body:file});
    const data=await response.json().catch(()=>({error:'Upload failed'}));
    if(!response.ok)throw Error(data.error||'Upload failed');
    return data;
  }
  // Freeze an independent caret Range before the OS file picker steals focus.
  // The global savedSelection changes during asynchronous uploads and must not
  // be used to place attachments once the picker closes.
  let attachmentInsertion=null,attachmentPointerCaptured=false;
  function captureAttachmentInsertion(){
    const note=current(),editor=$('rich-editor'),sel=window.getSelection();
    if(!note)return;
    let range=null;
    if(sel?.rangeCount&&editor.contains(sel.anchorNode)&&editor.contains(sel.focusNode))
      range=sel.getRangeAt(0).cloneRange();
    else if(savedSelection&&editor.contains(savedSelection.startContainer))
      range=savedSelection.cloneRange();
    if(!range){range=document.createRange();range.selectNodeContents(editor);range.collapse(false);}
    attachmentInsertion={noteId:note.id,range};
  }
  // A gallery is an insertion target only when the caret is actually inside it.
  // Empty paragraphs below images are deliberate new lines, never "add beside".
  function imageGalleryAtCaret(range,editor){
    if(!range||!editor.contains(range.startContainer))return null;
    const node=range.startContainer;
    const el=node.nodeType===1?node:node.parentElement;
    const gallery=el?.closest?.('[data-asset-gallery="1"]');
    return gallery&&editor.contains(gallery)?gallery:null;
  }
  function galleryInsertIndex(gallery,range){
    if(range.startContainer===gallery)return Math.min(range.startOffset,gallery.childNodes.length);
    let node=range.startContainer;
    while(node&&node.parentNode!==gallery)node=node.parentNode;
    if(!node)return gallery.childNodes.length;
    return Array.prototype.indexOf.call(gallery.childNodes,node);
  }
  function placeCaretIn(block){
    const sel=window.getSelection(),range=document.createRange();
    range.selectNodeContents(block);range.collapse(true);
    sel.removeAllRanges();sel.addRange(range);
    savedSelection=range.cloneRange();
  }
  // Insert a block exactly at a text caret. Split text paragraphs so words on
  // either side keep their original order instead of pushing the image to the end.
  function insertImageBlockAtRange(editor,range,figure){
    const gallery=document.createElement('div');
    gallery.dataset.assetGallery='1';
    gallery.append(figure);
    let top=range.startContainer;
    while(top&&top!==editor&&top.parentNode!==editor)top=top.parentNode;
    if(top===editor){
      const offset=range.startContainer===editor?range.startOffset:editor.childNodes.length;
      const first=editor.firstElementChild;
      const index=first?.hasAttribute('data-note-title')?Math.max(1,offset):offset;
      editor.insertBefore(gallery,editor.childNodes[index]||null);
    }else if(top&&top.parentNode===editor){
      if(/^(P|DIV|H1|H2|H3|BLOCKQUOTE)$/.test(top.tagName)&&
          !top.hasAttribute('data-asset-gallery')&&!top.hasAttribute('data-note-title')){
        const remainder=range.cloneRange();
        remainder.setEnd(top,top.childNodes.length);
        const tail=remainder.extractContents();
        top.insertAdjacentElement('afterend',gallery);
        const following=document.createElement(top.tagName==='DIV'?'p':top.tagName.toLowerCase());
        following.append(tail);
        if(!following.textContent&&!following.querySelector('br'))following.append(document.createElement('br'));
        gallery.insertAdjacentElement('afterend',following);
        if(!top.textContent&&!top.querySelector('br'))top.append(document.createElement('br'));
        return {gallery,following};
      }
      top.insertAdjacentElement('afterend',gallery);
    }else editor.append(gallery);
    const following=document.createElement('p');
    following.append(document.createElement('br'));
    gallery.insertAdjacentElement('afterend',following);
    return {gallery,following};
  }
  function insertAttachmentAtSavedCaret(markup,isImage=false){
    const bookmark=attachmentInsertion,note=bookmark&&findNote(bookmark.noteId);
    if(!note||note.deleted||note.purged){showToast('Original note unavailable');return false;}
    if(current()?.id!==note.id){
      // Preserve the destination note even if an upload finishes after a tab switch.
      note.html=safeHtml((note.html||'')+(isImage?'<div data-asset-gallery="1">'+
        markup.slice(0,markup.indexOf('</figure>')+9)+'</div><p><br></p>':markup));
      note.updatedAt=stamp();persist();renderSidebar();renderDesktopNotes();renderIos();
      return true;
    }
    const editor=$('rich-editor'),range=bookmark.range;
    editor.focus({preventScroll:true});
    if(isImage){
      const template=document.createElement('template');
      template.innerHTML=markup;
      const figure=template.content.querySelector('figure[data-kind="image"]');
      if(!figure)return false;
      let gallery=imageGalleryAtCaret(range,editor),following=null,position;
      if(gallery){
        position=galleryInsertIndex(gallery,range);
        gallery.insertBefore(figure,gallery.childNodes[position]||null);
        following=gallery.nextElementSibling;
        if(!following?.matches('p')){
          following=document.createElement('p');
          following.append(document.createElement('br'));
          gallery.insertAdjacentElement('afterend',following);
        }
      }else{
        const live=range&&editor.contains(range.startContainer)&&editor.contains(range.endContainer)?
          range.cloneRange():(()=>{const r=document.createRange();r.selectNodeContents(editor);r.collapse(false);return r;})();
        // Do not delete a user's text selection when adding a picture.
        live.collapse(false);
        ({gallery,following}=insertImageBlockAtRange(editor,live,figure));
        position=0;
      }
      const next=document.createRange();
      next.setStart(gallery,Math.min(position+1,gallery.childNodes.length));next.collapse(true);
      bookmark.range=next.cloneRange(); // multiple selected images stay adjacent
      placeCaretIn(following); // manual next insertion follows the visible caret
      hydrateAssets();onEditorInput();return true;
    }
    if(range&&editor.contains(range.startContainer)&&editor.contains(range.endContainer)){
      const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range.cloneRange());
      if(!document.execCommand('insertHTML',false,markup)){
        const live=sel.getRangeAt(0);live.deleteContents();
        const frag=live.createContextualFragment(markup),last=frag.lastChild;
        live.insertNode(frag);
        if(last){live.setStartAfter(last);live.collapse(true);sel.removeAllRanges();sel.addRange(live);}
      }
    }else{
      editor.insertAdjacentHTML('beforeend',markup);
      const sel=window.getSelection(),end=document.createRange();
      end.selectNodeContents(editor);end.collapse(false);
      sel.removeAllRanges();sel.addRange(end);
    }
    const sel=window.getSelection();
    if(sel?.rangeCount)bookmark.range=sel.getRangeAt(0).cloneRange();
    hydrateAssets();onEditorInput();saveSelection();return true;
  }
  async function insertAttachments(files){
    if(!files?.length)return;
    if(!attachmentInsertion)captureAttachmentInsertion();
    for(const file of files){
      try{
        showToast('Uploading '+file.name+'…');
        const data=await uploadAttachment(file);
        const image=/^image\/(png|jpeg|webp|gif|avif)$/i.test(data.mime);
        const available=$('rich-editor').clientWidth||window.innerWidth-32;
        const imageWidth=image&&window.innerWidth<=760?
          Math.max(120,Math.min(170,Math.floor((available-18)/2))):240;
        const figure='<figure data-asset-id="'+esc(data.id)+'" data-kind="'+(image?'image':'file')+
          '" data-name="'+esc(data.name)+'" data-mime="'+esc(data.mime)+'" data-width="'+imageWidth+'" contenteditable="false">'+
          (image?'<img data-asset-image="'+esc(data.id)+'" alt="Attached image">':'<span>📎 '+esc(data.name)+'</span>')+
          (image?'':'<figcaption>'+esc(data.name)+'</figcaption>')+'</figure><p><br></p>';
        if(insertAttachmentAtSavedCaret(figure,image))showToast('Attached '+file.name);
      }catch(error){showToast(error.message);}
    }
    attachmentInsertion=null;
    $('attachment-input').value='';
  }
  function resizeAsset(figure,direction){
    const current=Number(figure.dataset.width)||240;
    figure.dataset.width=String(Math.max(120,Math.min(900,current+direction*80)));
    figure.style.width=figure.dataset.width+'px';
    onEditorInput();
  }
  // Format source with a limited, sandbox-free tokenizer; no external CDN.
  // Offline, language-neutral tokens for scripts, markup, SQL and JSON.
  const codeKeywords=new Set(('abstract add after all alter and as async await break by case catch class const continue create database def default delete distinct do elif else enum except export extends false finally fn for from func function get global go group having if implements import in inner insert into interface is join lambda let limit local match module new nil none not null of on or order package pass private protected public raise return self select set static struct super switch table then throw true try type typeof union unique unless until update use using val var void when where while with yield').split(' '));
  const codeBuiltins=new Set(('Array Boolean Date Error JSON Map Math Number Object Promise RegExp Set String Symbol console document fetch window navigator print len range open list dict int float str bool self this require process module exports echo printf alert setTimeout setInterval parseInt parseFloat True False None NULL').split(' '));
  function colorizeCode(code){
    const source=code.textContent.replace(/\u00a0/g,' ');
    if(source.length>45000)return;
    const token=/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|@[\w-]+|\b[A-Za-z_$][\w$-]*\b|[+\-*\/%=<>!?&|~^]+/g;
    let out='',at=0;
    for(const match of source.matchAll(token)){
      out+=esc(source.slice(at,match.index));
      const word=match[0],before=source.slice(Math.max(0,match.index-3),match.index),after=source.slice(match.index+word.length);
      const kind=/^(\/\/|#|\/\*|<!--|--)/.test(word)?'comment':
        /^[\"'\x60]/.test(word)?(/^\s*:/.test(after)?'property':'string'):
        /^(?:\d|0x)/i.test(word)?'number':
        /^(?:true|false|null|none|nil|undefined)$/i.test(word)?'literal':
        codeKeywords.has(word.toLowerCase())?'keyword':
        codeBuiltins.has(word)?'builtin':
        before.endsWith('<')||before.endsWith('</')?'tag':
        word.startsWith('@')?'variable':
        /^[A-Z][A-Za-z0-9_]*$/.test(word)?'type':
        /^\s*\(/.test(after)?'function':
        /^\s*:/.test(after)?'property':
        /^[+\-*\/%=<>!?&|~^]+$/.test(word)?'operator':null;
      out+=kind?'<span data-token="'+kind+'">'+esc(word)+'</span>':esc(word);
      at=match.index+word.length;
    }
    out+=esc(source.slice(at));
    if(code.innerHTML!==out)code.innerHTML=out;
  }
  // Preserve both selection endpoints and direction when recoloring code.
  function highlightCodeLive(code){
    if(!code?.isConnected)return;
    const sel=window.getSelection();
    if(!sel?.rangeCount||!code.contains(sel.anchorNode)||!code.contains(sel.focusNode)){
      colorizeCode(code);return;
    }
    const offsetOf=(node,offset)=>{
      const r=document.createRange();r.selectNodeContents(code);
      try{r.setEnd(node,offset);return r.toString().length;}catch(e){return null;}
    };
    const a=offsetOf(sel.anchorNode,sel.anchorOffset),f=offsetOf(sel.focusNode,sel.focusOffset);
    if(a===null||f===null){colorizeCode(code);return;}
    colorizeCode(code);
    const pointAt=pos=>{
      const walker=document.createTreeWalker(code,NodeFilter.SHOW_TEXT);
      let node,last=null,left=Math.max(0,pos);
      while((node=walker.nextNode())){
        last=node;
        if(left<=node.textContent.length)return [node,left];
        left-=node.textContent.length;
      }
      if(!last){last=document.createTextNode('');code.append(last);}
      return [last,last.textContent.length];
    };
    const [an,ao]=pointAt(a),[fn,fo]=pointAt(f);
    try{
      if(sel.setBaseAndExtent)sel.setBaseAndExtent(an,ao,fn,fo);
      else{
        const r=document.createRange();
        if(a<=f){r.setStart(an,ao);r.setEnd(fn,fo);}
        else{r.setStart(fn,fo);r.setEnd(an,ao);}
        sel.removeAllRanges();sel.addRange(r);
      }
      saveSelection();
    }catch(e){console.warn('Code caret restore skipped',e);}
  }
  function highlightBlocks(){
    $('rich-editor').querySelectorAll('pre[data-code-block]>code').forEach(code=>{
      if(!code.contains(document.activeElement)&&!code.contains(window.getSelection()?.anchorNode))
        colorizeCode(code);
    });
  }
  function insertCodeBlock(){
    saveSelection();
    insertAtCursor('<pre data-code-block="1" data-language="auto"><code contenteditable="true" spellcheck="false"><br></code></pre><p><br></p>');
    const code=[...$('rich-editor').querySelectorAll('pre[data-code-block]>code')].at(-1);
    if(code){
      code.focus({preventScroll:true});
      const selection=window.getSelection(),range=document.createRange();
      range.selectNodeContents(code);range.collapse(false);
      selection.removeAllRanges();selection.addRange(range);saveSelection();
    }
  }
  async function insertTable(){
    saveSelection();
    const colValue=await ask('New table','How many columns? (1–12)','3');
    if(colValue===null)return;
    const rowValue=await ask('New table','How many rows? (1–30)','3');
    if(rowValue===null)return;
    const columns=Math.max(1,Math.min(12,Number.parseInt(colValue,10)||3));
    const rows=Math.max(1,Math.min(30,Number.parseInt(rowValue,10)||3));
    const html='<div class="table-scroll"><table data-note-table="1"><tbody>'+
      Array.from({length:rows},(_,r)=>'<tr>'+Array.from({length:columns},()=>'<'+(r===0?'th':'td')+' data-col-width="120" data-row-height="38" style="width:120px;height:38px"><br></'+(r===0?'th':'td')+'>').join('')+'</tr>').join('')+
      '</tbody></table></div><p><br></p>';
    insertAtCursor(html);
  }
  function modifyTable(action,cell){
    if(!cell?.isConnected)return;
    const table=cell.closest('table');if(!table)return;
    const row=cell.closest('tr'),allRows=[...table.querySelectorAll('tr')],index=allRows.indexOf(row),col=[...row.children].indexOf(cell);
    const makeCell=(tag,width=120)=>{const el=document.createElement(tag);el.dataset.colWidth=String(width);el.dataset.rowHeight='38';el.style.width=width+'px';el.style.height='38px';el.innerHTML='<br>';return el;};
    if(action==='table-row-add'){const clone=document.createElement('tr');for(const c of row.children)clone.append(makeCell('td',Number(c.dataset.colWidth)||120));row.after(clone);}
    else if(action==='table-row-delete'){if(allRows.length<=1)return;row.remove();}
    else if(action==='table-col-add'){for(const r of allRows){const target=r.children[col];if(target)target.after(makeCell(target.tagName.toLowerCase(),Number(target.dataset.colWidth)||120));}}
    else if(action==='table-col-delete'){if(row.children.length<=1)return;for(const r of allRows)r.children[col]?.remove();}
    else if(['table-wider','table-narrower'].includes(action)){
      const next=Math.max(60,Math.min(800,(Number(cell.dataset.colWidth)||120)+(action==='table-wider'?40:-40)));
      for(const r of allRows){const c=r.children[col];if(c){c.dataset.colWidth=String(next);c.style.width=next+'px';}}
    }else if(['table-taller','table-shorter'].includes(action)){
      const next=Math.max(28,Math.min(400,(Number(cell.dataset.rowHeight)||38)+(action==='table-taller'?18:-18)));
      for(const c of row.children){c.dataset.rowHeight=String(next);c.style.height=next+'px';}
    }else if(action==='table-delete'){table.closest('.table-scroll')?.remove();if(table.isConnected)table.remove();}
    onEditorInput();
  }
  const codeOptions=()=>[
    {ico:'file',label:'Copy code',action:'code-copy'},
    {ico:'edit',label:'Change language…',action:'code-language'},
    {ico:'check',label:'Refresh syntax colors',action:'code-colorize'},
    {divider:true},{ico:'trash',label:'Remove code block',action:'code-delete',danger:true}
  ];
  const tableOptions=()=>[
    {ico:'plus',label:'Insert row below',action:'table-row-add'},
    {ico:'plus',label:'Insert column right',action:'table-col-add'},
    {ico:'arrow',label:'Wider column +40px',action:'table-wider'},
    {ico:'arrow',label:'Narrower column −40px',action:'table-narrower'},
    {ico:'arrow',label:'Taller row +18px',action:'table-taller'},
    {ico:'arrow',label:'Shorter row −18px',action:'table-shorter'},
    {divider:true},
    {ico:'trash',label:'Delete this row',action:'table-row-delete'},
    {ico:'trash',label:'Delete this column',action:'table-col-delete'},
    {ico:'trash',label:'Delete table',action:'table-delete',danger:true}
  ];
  function format(cmd,val=null){
    const editor=$('rich-editor');
    editor.focus({preventScroll:true});restoreSelection();
    if(cmd==='foreColor'||cmd==='hiliteColor')document.execCommand('styleWithCSS',false,true);
    if(cmd==='checklist'){
      const before=new Set(editor.querySelectorAll('p[data-checklist="1"]'));
      document.execCommand('insertHTML',false,'<p data-checklist="1"><span data-checkbox="0" contenteditable="false" role="checkbox" aria-label="Checklist item" aria-checked="false" tabindex="0">☐</span>&nbsp;</p>');
      const newBlock=[...editor.querySelectorAll('p[data-checklist="1"]')].find(p=>!before.has(p));
      if(newBlock)moveCaretAfterCheckbox(newBlock);
      else editor.focus({preventScroll:true});
    }else if(cmd==='createLink'){
      ask('Insert a link','Existing note title or https:// URL','').then(target=>{
        if(!target?.trim())return;
        const value=target.trim();
        const linked=visible().find(n=>n.title.toLocaleLowerCase()===value.toLocaleLowerCase());
        editor.focus();restoreSelection();
        if(linked)document.execCommand('insertHTML',false,'<a data-note-id="'+esc(linked.id)+'">'+esc(linked.title)+'</a>');
        else if(/^https?:\/\//i.test(value)){
          const sel=window.getSelection();
          if(sel?.toString())document.execCommand('createLink',false,value);
          else document.execCommand('insertHTML',false,'<a href="'+esc(value)+'" target="_blank" rel="noopener noreferrer">'+esc(value)+'</a>');
        }else{showToast('Enter an existing note title or a valid web URL');return;}
        onEditorInput();
      });return;
    }else if(cmd==='style'){
      document.execCommand('formatBlock',false,val||'p');
    }else document.execCommand(cmd,false,val);
    onEditorInput();saveSelection();
  }
  function ask(title,label,defaultValue=''){
    return new Promise(resolve=>{
      if(pendingDialog)pendingDialog(null);
      const modal=$('action-dialog');
      $('action-heading').textContent=title;$('action-label').textContent=label;
      $('action-input').value=defaultValue;
      pendingDialog=resolve;modal.showModal();$('action-input').focus();$('action-input').select();
    });
  }
  function finishAsk(confirmed){
    if(!pendingDialog)return;
    const fn=pendingDialog;pendingDialog=null;
    const value=confirmed?$('action-input').value:null;$('action-dialog').close();fn(value);
  }
  function confirmAction(title,message){
    return new Promise(resolve=>{
      if(pendingDialog)pendingDialog(null);
      const modal=$('confirm-dialog');$('confirm-heading').textContent=title;$('confirm-text').textContent=message;
      pendingDialog=resolve;modal.showModal();
    });
  }
  function finishConfirm(ok){
    if(!pendingDialog)return;const fn=pendingDialog;pendingDialog=null;$('confirm-dialog').close();fn(!!ok);
  }
  function showMenu(x,y,items,context={}){
    hideContext();
    const menu=$('context-menu');menuContext=context;
    menu.innerHTML=items.map(item=>item.divider?'<div class="context-divider"></div>':
      '<button role="menuitem" data-menu-action="'+esc(item.action)+'" class="'+(item.danger?'danger-action':'')+'">'+icon(item.ico||'file')+
        '<span>'+esc(item.label)+'</span></button>').join('');
    menu.hidden=false;
    requestAnimationFrame(()=>{
      menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-12))+'px';
      menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-12))+'px';
      menu.classList.add('visible');
    });
  }
  function hideContext(){$('context-menu').hidden=true;$('context-menu').classList.remove('visible');menuContext=null;}
  const noteOptions=n=>n.deleted?
    [{ico:'refresh',label:'Restore to original folder',action:'restore-note'}]:[
    {ico:'edit',label:'Rename',action:'rename-note'},
    {ico:'file',label:'Open in tab',action:'open-note'},
    {ico:'star',label:n.starred?'Remove favorite':'Add to favorites',action:'star-note'},
    {ico:'folder',label:'Move to folder',action:'move-note'},
    {ico:'link',label:'Copy note link',action:'copy-note-link'},
    {divider:true},
    {ico:'archive',label:n.archived?'Unarchive':'Archive',action:'archive-note'},
    {ico:'download',label:'Export HTML',action:'export-note'},
    {ico:'trash',label:'Move to Trash',action:'delete-note',danger:true}
  ];
  const trashOptions=()=>[{ico:'trash',label:'Empty Trash permanently…',action:'empty-trash',danger:true},{ico:'file',label:'Open Trash',action:'open-trash'}];
  const deletedFolderOptions=()=>[{ico:'refresh',label:'Restore folder to original location',action:'folder-restore'}];
  function restoreFolderChain(folder){
    let changed=false;
    const seen=new Set();
    for(let name=folder;name&&name!=='Inbox'&&!seen.has(name);name=folderParent(name)){
      seen.add(name);
      if(!state.folders.includes(name)||state.folderTrash?.[name]?.purged)break;
      if(state.folderTrash?.[name]?.deleted){
        state.folderTrash[name]={deleted:false,purged:false,updatedAt:stamp()};
        changed=true;
      }
    }
    return changed;
  }
  const folderOptions=folder=>[
    {ico:'plus',label:'New note here',action:'folder-new'},
    {ico:'star',label:pinnedFolders.includes(folder)?'Unpin folder':'Pin folder',action:pinnedFolders.includes(folder)?'folder-unpin':'folder-pin'},
    {ico:'folder',label:'New subfolder',action:'folder-subfolder'},
    ...(folderParent(folder)?[{ico:'folder',label:'Move folder to top level',action:'folder-to-root'}]:[]),
    {ico:'edit',label:'Rename folder',action:'folder-rename'},
    {ico:'folder',label:'Open folder',action:'folder-open'},
    {divider:true},
    {ico:'trash',label:'Delete folder',action:'folder-delete',danger:true}
  ];
  const appOptions=()=>isFolderTab(activeTab)?[
    {ico:'plus',label:'New note in this folder',action:'active-folder-new'},
    {ico:'edit',label:'Rename this folder',action:'active-folder-rename'},
    {ico:'x',label:'Close folder tab',action:'close-tab'},
    {divider:true},
    {ico:'refresh',label:'Sync now',action:'sync'}
  ]:[
    {ico:'plus',label:'New note',action:'new-note'},
    {ico:'folder',label:'New folder',action:'new-folder'},
    {divider:true},
    {ico:'star',label:'Favorite current note',action:'star-note'},
    {ico:'download',label:'Export note',action:'export-note'},
    {divider:true},
    {ico:'palette',label:'Appearance & settings',action:'settings'},
    {ico:'refresh',label:'Sync now',action:'sync'},
    {ico:'trash',label:'Move note to trash',action:'delete-note',danger:true}
  ];
  const tabBlankOptions=()=>[
    {ico:'plus',label:'New note in tab',action:'new-note'},
    ...(lastClosedTab&&tabExists(lastClosedTab)?[{ico:'refresh',label:'Reopen closed tab',action:'restore-tab'}]:[]),
    {ico:'file',label:'Close active tab',action:'close-tab'},
    {ico:'x',label:'Close other tabs',action:'close-other-tabs'},
    {divider:true},
    {ico:'folder',label:'New folder',action:'new-folder'},
    {ico:'palette',label:'Appearance & settings',action:'settings'}
  ];

  // Fast, private offline spelling hints. Built-in browser spellcheck remains
  // available with Shift + right-click for its full installed dictionaries.
  // This list is deliberately conservative. Only explicit, unambiguous typos
  // are automatically replaced on Space; other candidates remain suggestions.
  const autoFixPairs={
    teh:'the',adn:'and',thier:'their',recieve:'receive',recieved:'received',
    acheive:'achieve',beleive:'believe',becuase:'because',becouse:'because',
    definetly:'definitely',definately:'definitely',seperate:'separate',
    adress:'address',addres:'address',enviroment:'environment',
    goverment:'government',occurence:'occurrence',occured:'occurred',
    succesful:'successful',sucess:'success',freind:'friend',
    freinds:'friends',wierd:'weird',untill:'until',wich:'which',
    langauge:'language',mesage:'message',messege:'message',
    tommorow:'tomorrow',tommorrow:'tomorrow',immediatly:'immediately',
    begining:'beginning',writting:'writing',comming:'coming',
    beleif:'belief',seperately:'separately',grammer:'grammar',
    neccessary:'necessary',necesary:'necessary',expierence:'experience',
    calender:'calendar',resturant:'restaurant',privat:'private',
    notees:'notes',sycn:'sync',cluod:'cloud',becasue:'because',
    woud:'would',shoud:'should',coud:'could',qick:'quick',
    هاذا:'هذا',هاذه:'هذه',لاكن:'لكن',الكن:'لكن',
    اللغه:'اللغة',مدرسه:'مدرسة',تجربه:'تجربة',
    كتابه:'كتابة',ملاحظه:'ملاحظة',ملاخظة:'ملاحظة',
    الملاحضات:'الملاحظات',الملاحضه:'الملاحظة',
    حتي:'حتى',اليومم:'اليوم',سوال:'سؤال',
    شيئ:'شيء',بالتاكيد:'بالتأكيد',
    الضاهر:'الظاهر',الظابط:'الضابط',الغه:'اللغة',
    الاخطااء:'الأخطاء',الكلماات:'الكلمات'
  };
  Object.assign(autoFixPairs,{
    transportationn:'transportation',transportaion:'transportation',transportaton:'transportation',
    achivement:'achievement',acheivement:'achievement',acheivment:'achievement',
    acess:'access',acesss:'access',accomodate:'accommodate',
    acommodate:'accommodate',arguement:'argument',arguements:'arguments',
    basicly:'basically',beutiful:'beautiful',beautifull:'beautiful',
    commited:'committed',committment:'commitment',conection:'connection',
    conected:'connected',conected:'connected',curiousity:'curiosity',
    decison:'decision',developement:'development',diffrent:'different',
    differnt:'different',dissapear:'disappear',embarass:'embarrass',
    embarassing:'embarrassing',existance:'existence',experiance:'experience',
    exellent:'excellent',explaination:'explanation',extention:'extension',
    febuary:'february',finaly:'finally',foriegn:'foreign',
    fourty:'forty',gramatically:'grammatically',happend:'happened',
    happendd:'happened',heigth:'height',improvment:'improvement',
    intresting:'interesting',intrested:'interested',knowlege:'knowledge',
    learing:'learning',lisence:'license',maintainance:'maintenance',
    managment:'management',neccesary:'necessary',noticable:'noticeable',
    occassion:'occasion',ocassion:'occasion',oppurtunity:'opportunity',
    oportunity:'opportunity',paralell:'parallel',perfomance:'performance',
    persistant:'persistent',personnal:'personal',privelege:'privilege',
    profesion:'profession',profesional:'professional',pronounciation:'pronunciation',
    recomend:'recommend',reccomend:'recommend',relevent:'relevant',
    remmember:'remember',responsiblity:'responsibility',restaraunt:'restaurant',
    securty:'security',similiar:'similar',sincerly:'sincerely',
    succesfully:'successfully',sucessfully:'successfully',surpise:'surprise',
    throught:'through',transfered:'transferred',truely:'truly',
    unfortunatly:'unfortunately',unneccessary:'unnecessary',usefull:'useful',
    vaccum:'vacuum',wether:'whether',writter:'writer',
    الإملائيه:'الإملائية',المجموعه:'المجموعة',الكومبيوتر:'الكمبيوتر',
    المعلوماتت:'المعلومات',الرساله:'الرسالة',الصفحه:'الصفحة',التطبيقق:'التطبيق'
  });
  const correctionPairs={
    teh:'the',adn:'and',thier:'their',recieve:'receive',recieved:'received',
    acheive:'achieve',beleive:'believe',becuase:'because',becouse:'because',
    definetly:'definitely',definately:'definitely',seperate:'separate',
    adress:'address',addres:'address',enviroment:'environment',
    goverment:'government',occurence:'occurrence',occured:'occurred',
    succesful:'successful',sucess:'success',freind:'friend',
    freinds:'friends',wierd:'weird',untill:'until',wich:'which',
    langauge:'language',mesage:'message',messege:'message',
    tommorow:'tomorrow',tommorrow:'tomorrow',tommorow:'tomorrow',
    accross:'across',alot:'a lot',immediatly:'immediately',
    begining:'beginning',writting:'writing',comming:'coming',
    beleif:'belief',seperately:'separately',grammer:'grammar',
    neccessary:'necessary',necesary:'necessary',expierence:'experience',
    calender:'calendar',resturant:'restaurant',privat:'private',
    notees:'notes',sycn:'sync',cluod:'cloud',becasue:'because',
    woud:'would',shoud:'should',coud:'could',qick:'quick',
    هاذا:'هذا',هاذه:'هذه',هاذي:'هذه',هاذين:'هذين',
    هية:'هي',لاكن:'لكن',الكن:'لكن',الان:'الآن',
    اللغه:'اللغة',مدرسه:'مدرسة',تجربه:'تجربة',
    كتابه:'كتابة',ملاحظه:'ملاحظة',ملاخظة:'ملاحظة',
    الملاحضات:'الملاحظات',الملاحضه:'الملاحظة',
    حتي:'حتى',اليومم:'اليوم',سوال:'سؤال',
    اساله:'أسئلة',شيئ:'شيء',مشاءالله:'ما شاء الله',
    انشاءالله:'إن شاء الله',بالتاكيد:'بالتأكيد',
    الضاهر:'الظاهر',الظابط:'الضابط',خطا:'خطأ',
    مساله:'مسألة',الغه:'اللغة',الاخطاء:'الأخطاء',
    لوحه:'لوحة',الكلمه:'الكلمة',الكلماات:'الكلمات',
    ايميل:'إيميل',الانكليزيه:'الإنكليزية'
  };
  // Extra frequent-word vocabulary for offline right-click candidates.
  const extraWords=(`
    address addresses addressing accepted access accurate accuracy action active actual add added adding admin advice affect again against airplane album align all already always amazing analysis android anniversary another answer answered answers apartment apparent appearance apple approach apps april arabic archive archived article artificial assistant atmosphere auto automatic automatically available aware background backup basic beautiful beauty become beginning believe beyond browser business button calendar cancel category celebration center century certain change changed changes changing chart check checking checklist checked child children choice choose cloud code collection comfortable communication compare complete completed computer connection connections connect connected continue continued conversation correct corrected correction correctly country create created creating creative creativity customer customers dashboard database data date daughter decision decorative delay delete deleted deleting design designer desktop determine development device dictionary difference different digital direct directly disable discover discovery display displays document documents download downloaded drag dynamic easily education effective efficiently electric electronic electricity elegant email emails enable enabled encouragement english enormous enough enter entered environment especially essential example exactly excellent exception excitement exercise experience explain explanation extension favorite favorites feature features February financial finally finished flight focus folder folders follow following font fonts formatting forward frequent frequently friends future geography github global government grammar great group groups guidance hamburger helpful history holiday home hours hover human idea ideas identity illustration image images improve improved improvements information input insert inside instagram installation installed integration interaction internet intuitive invitation issue javascript journey language languages latest layout leading learning leave leaving left letter lightweight limits link linked links listen location login long look looking lovely lunch manual march media medical medium memory menu menus message messages microsoft miles millions minute minutes mobile model month months morning moving music native navigation network news night note notes notice november number numbers obvious office offline official online open opened option options ordered organization organise organize original output outside paragraph paragraphs partner password passwords performance personal phone phrase picture pictures pinned platform please plugin polish possible practical prefer preference preferences prepare present previous privacy private product project publish punctuation quick quiet reach reading ready receive recent recommend recommendation reconnect reconnecting recover recovery redirect reduced reference refresh regular relevant reliable remember reminder remove removed repeat replace replaced report request requested reserve response responsive result restore restored retry review right risk romance romantic routine save saved saving schedule search secure security select selected selection sentences september session settings sharing shopping should side sidebar signup similar simple simplify skill small smooth solution solve source space special spelling standard start started state status stay sticky storage store strong structure style successful suggestions summary support supported sure syntax system table tab tabs tag tagalog task technical technology test tested testing text textarea theme themes third thought thoughtful thread time title today tomorrow tonight tool tools translate translated translation travel travel time trash tricky trust tutorial type typing uncle under underline undone undo unique unlock updated upload user users useful utility vacation value verify version video view visitor visible voice warm weather web website welcome window windows word words work working workspace would writing written wrong year yesterday`).split(/\s+/u);
  const commonWords=new Set((
    'the and that this these those what when where which while whether with within without '+
    'note notes writing written writer word words writing correction spell spelling suggestions '+
    'english arabic language languages character characters letter letters title text typed type '+
    'editing editor edit delete enter keyboard number numbers copy paste save saved '+
    'hello world friend friends again because tomorrow today evening morning night '+
    'work house family from your you are were was been have has had their there they '+
    'some something anything available beautiful different important interesting '+
    'please thank thanks welcome good great very better best well now then before after '+
    'right left click button buttons font fonts zoom size small large change changes '+
    'check checklist cloud secure private session synced sync settings clean smooth '+
    'computer mobile phone screen screen keyboard software application application '+
    'في من على الى إلى عن هذا هذه هذين هكذا هو هي نحن أن أنا أنت نعم لا لو لكن '+
    'العربية العربي الانكليزية الإنجليزية اللغة لغات كلمة الكلمات كتابة كتابات '+
    'الكتابة ملاحظة الملاحظة الملاحظات الصحيح تصحيح صحيحة صحيح خطأ أخطاء عند '+
    'هنا هناك هناك الآن اليوم غدا غداً أمس ماذا لماذا كيف وين شنو شلون شكد '+
    'الموقع التطبيق الإعدادات الإختيار الاختيار الحروف الخطوط الخط حجم الشاشة '+
    'مربع مربعات علامة علامات الصح الاختيار خيار الخيارات تلفون تليفون جوال '+
    'الكمبيوتر الحاسوب العربية العراق بغداد الحياة العمل البيت الصديق الوقت '+
    'رسالة الرسالة النص الكلمات كتاب العربية هاي هسه بعد ويا عليها عليها تمام'
  ).split(/\s+/u).filter(Boolean).map(w=>w.toLocaleLowerCase()));
  for(const w of extraWords)commonWords.add(w.toLocaleLowerCase());
  function wordDistance(a,b){
    const row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      let prev=row[0];row[0]=i;
      for(let j=1;j<=b.length;j++){
        const old=row[j];
        row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));
        prev=old;
      }
    }
    return row[b.length];
  }
  function spellingSuggestions(word){
    if(!word||word.length<3||word.length>30)return [];
    const lower=word.toLocaleLowerCase(),direct=correctionPairs[lower];
    const upperFirst=w=>word[0]===word[0].toUpperCase()&&word[0]!==word[0].toLowerCase()?w[0].toUpperCase()+w.slice(1):w;
    if(direct)return [upperFirst(direct)];
    if(autoFixPairs[lower])return [upperFirst(autoFixPairs[lower])];
    if(commonWords.has(lower))return [];
    const max=lower.length>8?2:1;
    const scored=[];
    for(const candidate of commonWords){
      if(Math.abs(candidate.length-lower.length)>max||candidate[0]!==lower[0])continue;
      const distance=wordDistance(lower,candidate);
      if(distance>0&&distance<=max)scored.push({candidate,distance});
    }
    return scored.sort((a,b)=>a.distance-b.distance||a.candidate.length-b.candidate.length).slice(0,3).map(x=>upperFirst(x.candidate));
  }

  function autoCorrectOnSpace(e,editor){
    if(!autoCorrect||e.inputType!=='insertText'||e.data!==' '||e.isComposing)return;
    const selection=window.getSelection();
    if(!selection?.rangeCount||!selection.isCollapsed||!editor.contains(selection.anchorNode))return;
    const node=selection.anchorNode,offset=selection.anchorOffset;
    if(node?.nodeType!==3)return;
    const left=node.nodeValue.slice(0,offset);
    const match=/([\p{L}][\p{L}\p{M}’'-]{2,})$/u.exec(left);
    if(!match)return;
    const word=match[1],lower=word.toLocaleLowerCase();
    if(word===word.toLocaleUpperCase()||word.includes('@'))return;
    const correction=autoFixPairs[lower];
    if(!correction||correction.toLocaleLowerCase()===lower)return;
    let result=correction;
    if(word[0]===word[0].toUpperCase()&&word[0]!==word[0].toLowerCase())
      result=correction[0].toLocaleUpperCase()+correction.slice(1);
    e.preventDefault();
    const range=document.createRange();
    range.setStart(node,offset-word.length);
    range.setEnd(node,offset);
    selection.removeAllRanges();selection.addRange(range);
    // execCommand preserves native undo history in Chromium and Safari.
    const done=document.execCommand('insertText',false,result+' ');
    if(!done){
      range.deleteContents();
      const inserted=document.createTextNode(result+' ');
      range.insertNode(inserted);
      range.setStartAfter(inserted);range.collapse(true);
      selection.removeAllRanges();selection.addRange(range);
    }
    onEditorInput();
    showToast(word+' → '+result+' · Ctrl+Z to undo');
  }
  function findPointWord(event,editor){
    const selected=window.getSelection();
    let textNode=null,offset=0,range=null,title=editor.id==='note-title';
    if(title){
      const pos=editor.selectionStart??0;
      const text=editor.value;
      const re=/[\p{L}\p{M}][\p{L}\p{M}\p{N}'’-]*/gu;
      for(const match of text.matchAll(re)){
        if(match.index<=pos&&pos<=match.index+match[0].length)
          return {spellWord:match[0],spellStart:match.index,spellEnd:match.index+match[0].length,spellInput:true};
      }
      return {};
    }
    if(selected?.rangeCount&&!selected.isCollapsed&&editor.contains(selected.anchorNode)){
      const rangeSelected=selected.getRangeAt(0);
      const selText=selected.toString().trim();
      if(/^[\p{L}\p{M}'’-]{2,30}$/u.test(selText)){
        return {spellWord:selText,spellRange:rangeSelected.cloneRange(),spellInput:false};
      }
    }
    if(document.caretRangeFromPoint)range=document.caretRangeFromPoint(event.clientX,event.clientY);
    else if(document.caretPositionFromPoint){
      const caret=document.caretPositionFromPoint(event.clientX,event.clientY);
      if(caret){range=document.createRange();range.setStart(caret.offsetNode,caret.offset);range.collapse(true);}
    }
    if(!range||!editor.contains(range.startContainer))return {};
    textNode=range.startContainer;offset=range.startOffset;
    if(textNode.nodeType!==3)return {};
    const value=textNode.nodeValue;
    const re=/[\p{L}\p{M}][\p{L}\p{M}\p{N}'’-]*/gu;
    for(const match of value.matchAll(re)){
      if(match.index<=offset&&offset<=match.index+match[0].length){
        const wordRange=document.createRange();
        wordRange.setStart(textNode,match.index);
        wordRange.setEnd(textNode,match.index+match[0].length);
        return {spellWord:match[0],spellRange:wordRange,spellInput:false};
      }
    }
    return {};
  }
  function applyCorrection(ctx,index){
    const replacement=ctx?.suggestions?.[index];if(!replacement)return;
    if(ctx.spellInput){
      const input=$('note-title');input.focus({preventScroll:true});
      input.setRangeText(replacement,ctx.spellStart,ctx.spellEnd,'end');
      onTitleInput();showToast('Corrected');return;
    }
    const range=ctx.spellRange;
    if(!range||!$('rich-editor').contains(range.startContainer)){showToast('Text changed. Try again.');return;}
    const node=document.createTextNode(replacement);range.deleteContents();range.insertNode(node);
    range.setStartAfter(node);range.collapse(true);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    $('rich-editor').focus({preventScroll:true});savedSelection=range.cloneRange();
    onEditorInput();showToast('Corrected');
  }
  const editorOptions=(hasText,suggestions=[],word='')=>[
    ...(suggestions.length?suggestions.map((text,i)=>({ico:'check',label:'✓ '+text,action:'spell-apply-'+i})):
       word?[{ico:'check',label:'Spelling suggestions · browser',action:'spellcheck-help'}]:[]),
    ...(word?[{divider:true}]:[]),
    ...(hasText?[{ico:'file',label:'Copy',action:'edit-copy'},{ico:'edit',label:'Cut',action:'edit-cut'}]:[]),
    {ico:'file',label:'Paste',action:'edit-paste'},
    {ico:'list',label:'Select all',action:'edit-select-all'},
    {divider:true},
    ...(hasText?[
      {ico:'edit',label:'Replace selection…',action:'edit-replace'},
      {ico:'file',label:'Bold selection',action:'edit-bold'},
      {ico:'file',label:'Italic selection',action:'edit-italic'},
      {divider:true},
      {ico:'arrow',label:'Translate to Arabic ↗',action:'translate-ar'},
      {ico:'arrow',label:'Translate to English ↗',action:'translate-en'}
    ]:[]),
    {ico:'check',label:'Spelling & suggestions',action:'spellcheck-help'},
    {ico:'search',label:'Find in this note',action:'find-note'}
  ];
  function selectFolder(folder){openFolder(folder);}
  function setFilter(next){filter=next;search='';$('search').value='';if(next==='trash')notesCollapsed=false;saveUi();renderSidebar();closePanels();}
  function folderRename(old,newName){
    if(!newName||['inbox','notes'].includes(newName.toLocaleLowerCase())||state.folders.some(f=>f.toLocaleLowerCase()===newName.toLocaleLowerCase())){showToast('Choose a unique folder name');return;}
    state.folders=state.folders.map(f=>f===old?newName:f);pinnedFolders=pinnedFolders.map(f=>f===old?newName:f);
    state.folderOrder=state.folderOrder.map(f=>f===old?newName:f);
    const oldParents=state.folderParents||{},nextParents={};
    for(const [key,value] of Object.entries(oldParents))nextParents[key===old?newName:key]=value===old?newName:value;
    state.folderParents=nextParents;
    const orders={...state.noteOrder};
    if(Object.hasOwn(orders,old)){orders[newName]=orders[old];delete orders[old];}
    state.noteOrder=orders;
    if(collapsedPinnedFolders.delete(old))collapsedPinnedFolders.add(newName);
    state.notes.forEach(n=>{if(n.folder===old){n.folder=newName;n.updatedAt=stamp();}});
    if(filter==='folder:'+old)filter='folder:'+newName;
    tabs=tabs.map(id=>id===folderKey(old)?folderKey(newName):id);
    if(activeTab===folderKey(old))activeTab=folderKey(newName);
    if(lastClosedTab===folderKey(old))lastClosedTab=folderKey(newName);
    if(collapsedGroups.delete(old))collapsedGroups.add(newName);
    if(showAllGroups.delete(old))showAllGroups.add(newName);
    markOrganizationChanged();saveUi();renderAll();showToast('Folder renamed');
  }
  function removeFolder(folder){
    if(folder==='Inbox'||!state.folders.includes(folder))return;
    const now=stamp();
    state.folderTrash={...state.folderTrash,[folder]:{deleted:true,purged:false,updatedAt:now}};
    // Keep folder hierarchy and original note locations for one-click Restore.
    const hiddenNoteIds=new Set(state.notes.filter(n=>folderTrashed(n.folder)).map(n=>n.id));
    tabs=tabs.filter(id=>id!==folderKey(folder)&&!hiddenNoteIds.has(id));
    if(activeTab===folderKey(folder)||hiddenNoteIds.has(activeTab))activeTab=tabs.at(-1)||visible()[0]?.id||null;
    if(hiddenNoteIds.has(selected))selected=visible()[0]?.id||null;
    // Keep its pinned shortcut in local UI state; simply hide it while trashed,
    // so restoring the folder also restores its original pinned placement.
    markOrganizationChanged();saveUi();renderAll();showToast('Folder moved to Trash');
  }
  async function runAction(action,context) {
    const n=findNote(context?.id)||current(), folder=context?.folder;
    hideContext();
    if(action.startsWith('spell-apply-')){applyCorrection(context,Number(action.slice(12)));return;}
    if(action.startsWith('table-')){modifyTable(action,context?.cell);return;}
    if(action.startsWith('code-')){
      const pre=context?.codeBlock;if(!pre?.isConnected)return;
      const code=pre.querySelector('code');
      if(action==='code-copy')navigator.clipboard.writeText(code?.textContent||'').then(()=>showToast('Code copied')).catch(()=>showToast('Copy not available'));
      else if(action==='code-delete'){pre.remove();onEditorInput();}
      else if(action==='code-colorize'){if(code){colorizeCode(code);onEditorInput();}}
      else if(action==='code-language'){
        const lang=await ask('Code language','javascript, python, css, sql, html, etc.',pre.dataset.language||'javascript');
        if(lang!==null&&/^[a-z+#]{1,20}$/i.test(lang.trim())){
          pre.dataset.language=lang.trim().toLowerCase();colorizeCode(code);onEditorInput();
        }
      }
      return;
    }
    switch(action){
      case 'open-note':if(n)openNote(n.id);break;
      case 'folder-restore':if(folder&&state.folderTrash?.[folder]?.deleted&&!state.folderTrash?.[folder]?.purged){
        if(restoreFolderChain(folder)){
          markOrganizationChanged();renderAll();
          showToast('Folder restored to its original location');
        }
      }break;
      case 'asset-open':if(context?.assetId){
        try{
          const url=await assetUrl(context.assetId);
          const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.download=context.assetName||'attachment';
          link.click();
        }catch(error){showToast(error.message);}
      }break;
      case 'asset-shrink':if(context?.figure)resizeAsset(context.figure,-1);break;
      case 'asset-grow':if(context?.figure)resizeAsset(context.figure,1);break;
      case 'open-trash':setFilter('trash');break;
      case 'empty-trash':{
        const pending=state.notes.filter(item=>item.deleted&&!item.purged);
        const trashedFolders=state.folders.filter(f=>state.folderTrash?.[f]?.deleted&&!state.folderTrash?.[f]?.purged);
        if(!pending.length&&!trashedFolders.length){showToast('Trash is already empty');break;}
        const ok=await confirmAction('Empty Trash?','Permanently delete '+pending.length+' notes and '+trashedFolders.length+' folders? This cannot be undone.');
        if(!ok)break;
        const now=stamp();
        queueAssetCleanup(pending);
        pending.forEach(item=>{item.purged=true;item.deleted=true;item.html='';item.title='Deleted note';item.starred=false;item.archived=false;item.updatedAt=now;});
        const allPurgedFolders=new Set(trashedFolders);
        for(const folder of state.folders)if(trashedFolders.some(root=>folderDescends(folder,root)))allPurgedFolders.add(folder);
        queueAssetCleanup([...pending,...state.notes.filter(item=>allPurgedFolders.has(item.folder)&&!item.purged)]);
        for(const folder of allPurgedFolders){
          state.folderTrash[folder]={deleted:true,purged:true,updatedAt:now};
          state.notes.filter(item=>item.folder===folder&&!item.purged).forEach(item=>{
            item.purged=true;item.deleted=true;item.html='';item.title='Deleted note';item.updatedAt=now;
          });
        }
        state.organizationUpdatedAt=now;state.foldersUpdatedAt=now;
        const removed=new Set(pending.map(item=>item.id));
        tabs=tabs.filter(id=>!removed.has(id));
        if(removed.has(selected))selected=visible()[0]?.id||null;
        if(removed.has(activeTab))activeTab=tabs.at(-1)||selected;
        persist();saveUi();renderAll();showToast(pending.length+' notes permanently deleted');
      }break;
      case 'new-note':newNote();break;
      case 'new-folder':$('new-folder').click();break;
      case 'active-folder-new':if(isFolderTab(activeTab))newNote(activeTab.slice(7));break;
      case 'active-folder-rename':if(isFolderTab(activeTab)){
        const old=activeTab.slice(7);
        if(old==='Inbox'){showToast('Inbox cannot be renamed');break;}
        const name=await ask('Rename folder','Folder name',old);
        if(name!==null)folderRename(old,name.trim());
      }break;
      case 'settings':settingsOpen();break;
      case 'close-tab':if(activeTab)closeTab(activeTab);break;
      case 'close-other-tabs':if(activeTab){tabs=[activeTab];saveUi();noteTabs();}break;
      case 'restore-tab':if(lastClosedTab&&tabExists(lastClosedTab)){openTab(lastClosedTab);lastClosedTab=null;saveUi();}break;
      case 'rename-note':if(n){openNote(n.id);focusNoteHeading(true);}break;
      case 'star-note':if(n){n.starred=!n.starred;touchNote(n);showToast(n.starred?'Added to favorites':'Removed from favorites');}break;
      case 'move-note':if(n){const name=await ask('Move note','Folder: '+['Notes',...state.folders].join(' · '),folderLabel(n.folder));if(name===null)return;const chosen=name.trim(),f=['notes','inbox'].includes(chosen.toLocaleLowerCase())?'Inbox':state.folders.find(x=>x.toLocaleLowerCase()===chosen.toLocaleLowerCase());if(!f){showToast('Choose an existing folder');return;}if(moveNote(n.id,f))showToast('Note moved');}break;
      case 'copy-note-link':if(n){await navigator.clipboard.writeText('[['+n.title+']]');showToast('Note link copied');}break;
      case 'archive-note':if(n){n.archived=!n.archived;touchNote(n);showToast(n.archived?'Archived':'Restored from archive');}break;
      case 'restore-note':{
        const target=context?.id?findNote(context.id):null;
        if(!target?.deleted||target.purged)break;
        if(target.folder!=='Inbox'&&!state.folders.includes(target.folder))target.folder='Inbox';
        const restoredParent=restoreFolderChain(target.folder);
        target.deleted=false;target.updatedAt=stamp();
        if(restoredParent)markOrganizationChanged();
        else persist();
        renderAll();showToast('Note restored to '+folderLabel(target.folder));
      }break;
      case 'delete-note':if(n){
        if(n.deleted){showToast('Use Empty Trash to delete permanently');return;}
        n.deleted=true;n.updatedAt=stamp();
        tabs=tabs.filter(id=>id!==n.id);
        if(selected===n.id)selected=visible()[0]?.id||null;
        if(activeTab===n.id)activeTab=tabs.at(-1)||selected;
        if(activeTab&&!tabs.includes(activeTab))tabs.push(activeTab);
        persist();saveUi();renderAll();showToast('Note removed');
      }break;
      case 'export-note':if(n)exportNote(n);break;
      case 'folder-new':newNote(folder);break;
      case 'folder-pin':if(folder!=='Inbox'&&state.folders.includes(folder)&&!pinnedFolders.includes(folder)){
        pinnedFolders.push(folder);saveUi();renderSidebar();showToast('Folder pinned');
      }break;
      case 'folder-unpin':pinnedFolders=pinnedFolders.filter(f=>f!==folder);saveUi();renderSidebar();showToast('Folder unpinned');break;
      case 'folder-subfolder':createFolder(folder);break;
      case 'folder-to-root':if(folderParent(folder)&&moveFolder(folder,'Inbox','inside'))showToast('Moved to top level');break;
      case 'folder-open':selectFolder(folder);break;
      case 'folder-rename':{
        const name=await ask('Rename folder','New folder name',folder);
        if(name!==null)folderRename(folder,name.trim());
      }break;
      case 'folder-delete':removeFolder(folder);break;
      case 'edit-copy':case 'edit-cut':case 'edit-paste':case 'edit-replace':case 'edit-select-all':case 'edit-bold':case 'edit-italic':case 'translate-ar':case 'translate-en':case 'spellcheck-help':case 'find-note':await runEditAction(action,context);break;
      case 'sync':await syncNow();break;
    }
  }
  async function runEditAction(action,ctx={}){
    const input=ctx.input?$('note-title'):$('rich-editor');
    const restore=()=>{input.focus({preventScroll:true});if(!ctx.input)restoreSelection();else if(Number.isInteger(ctx.start))input.setSelectionRange(ctx.start,ctx.end);};
    const text=ctx.selectionText||'';
    if(action==='spellcheck-help'){
      input.spellcheck=true;
      showToast('Spelling underlines are on. Use Shift + right-click for browser suggestions.');
      return;
    }
    if(action==='find-note'){
      const needle=await ask('Find in note','Text to find',text);if(!needle)return;
      const found=(ctx.input?input.value:input.innerText).toLocaleLowerCase().includes(needle.toLocaleLowerCase());
      showToast(found?'Found in this note':'No matching text');return;
    }
    if(action.startsWith('translate-')){
      if(!text){showToast('Select text to translate first');return;}
      const lang=action==='translate-ar'?'ar':'en';
      window.open('https://translate.google.com/?sl=auto&tl='+lang+'&text='+encodeURIComponent(text),'_blank','noopener,noreferrer');
      return;
    }
    if(action==='edit-copy'||action==='edit-cut'){
      if(!text){showToast('Select some text first');return;}
      try{await navigator.clipboard.writeText(text);}catch(e){showToast('Copy permission unavailable');return;}
      if(action==='edit-cut'){
        restore();if(ctx.input){input.setRangeText('',ctx.start,ctx.end,'start');onTitleInput();}
        else{document.execCommand('delete');onEditorInput();}
      }else showToast('Copied');
      return;
    }
    if(action==='edit-select-all'){
      restore();if(ctx.input)input.select();else{
        const range=document.createRange();range.selectNodeContents(input);
        const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);saveSelection();
      }return;
    }
    if(action==='edit-paste'){
      try{
        const value=await navigator.clipboard.readText();restore();
        if(ctx.input){input.setRangeText(value,ctx.start,ctx.end,'end');onTitleInput();}
        else{document.execCommand('insertText',false,value);onEditorInput();}
      }catch(e){showToast('Allow clipboard access, or use Ctrl+V');}return;
    }
    if(action==='edit-replace'){
      if(!text){showToast('Select text first');return;}
      const value=await ask('Replace selection','Replacement text',text);if(value===null)return;
      restore();if(ctx.input){input.setRangeText(value,ctx.start,ctx.end,'end');onTitleInput();}
      else{document.execCommand('insertText',false,value);onEditorInput();}
      return;
    }
    if(['edit-bold','edit-italic'].includes(action)){
      if(ctx.input){showToast('Formatting is available inside the note body');return;}
      restore();format(action==='edit-bold'?'bold':'italic');
    }
  }
  function exportFile(name,content,type){
    const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportNote(n){
    exportFile((n.title.replace(/[^\p{L}\p{N} _.-]/gu,'')||'note')+'.html',
      '<!doctype html><html><head><meta charset="utf-8"><title>'+esc(n.title)+'</title></head><body><h1>'+esc(n.title)+'</h1>'+safeHtml(n.html)+'</body></html>',
      'text/html;charset=utf-8');showToast('Note exported');
  }
  function exportAll(){exportFile('MXNotes-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(state,null,2),'application/json');showToast('Backup downloaded');}
  async function importAll(file){
    if(!file)return;
    try{
      const obj=normalize(JSON.parse(await file.text()));
      const yes=await confirmAction('Import backup?','This replaces local notes with '+obj.notes.length+' imported notes.');
      if(!yes)return;flushEditorInput();state=obj;selected=state.notes[0]?.id||null;tabs=selected?[selected]:[];
      persist();saveUi();renderAll();showToast('Backup restored');
    }catch(e){showToast('Backup could not be opened');}
  }
  function makeSavedStatus(message){cloudStatus=message;updateCloudUI();}
  function updateCloudUI(){
    const confirmed=lastConfirmed&&ownerActive&&lastConfirmed.owner===true;
    $('sync-text').textContent=cloudStatus;
    $('sync-time').textContent=confirmed&&cloudStatus==='Saved to cloud'?'· '+timeAgo(lastConfirmed.at):'';
    $('sync-connection').textContent=ownerActive?(cloudStatus==='Saved to cloud'?'Connected · verified':cloudStatus):cloudReady?'Sign-in required':'Not configured';
    $('last-sync-confirmed').textContent=confirmed?new Date(lastConfirmed.at).toLocaleString():'Never verified';
    $('sync-now').disabled=syncing;$('sign-in').hidden=ownerActive;$('sign-out').hidden=!ownerActive;
    $('cloud-login-fields').hidden=ownerActive;
  }
  async function api(url,options={}){
    const response=await fetch(url,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});
    const data=await response.json().catch(()=>({error:'Unexpected server response'}));
    if(!response.ok)throw Object.assign(new Error(data.error||('HTTP '+response.status)),{status:response.status,remote:data});
    return data;
  }
  async function checkSession(){
    try{
      const result=await api('/api/session');
      cloudReady=!!result.configured;ownerActive=!!result.authenticated;
      if(!cloudReady)makeSavedStatus('Saved locally · Cloud not configured');
      else if(ownerActive){makeSavedStatus('Connecting…');await pullCloud();}
      else makeSavedStatus('Saved locally · Unlock cloud');
    }catch(e){cloudReady=false;ownerActive=false;makeSavedStatus('Saved locally · Cloud unavailable');}
    updateCloudUI();
  }
  async function unlock(){
    const password=$('owner-password').value;
    if(!password){$('auth-feedback').textContent='Enter your owner password.';return;}
    $('sign-in').disabled=true;$('auth-feedback').textContent='Unlocking private vault…';
    try{
      const data=await api('/api/session',{method:'POST',body:JSON.stringify({password})});
      ownerActive=!!data.authenticated;cloudReady=true;$('owner-password').value='';
      const ok=await pullCloud();
      if(ok){$('settings-modal').close();showToast('Private cloud connected');}
      else $('auth-feedback').textContent='Unlocked, but database sync could not be confirmed.';
    }catch(e){$('auth-feedback').textContent=e.message;showToast('Cloud login failed');}
    finally{$('sign-in').disabled=false;updateCloudUI();}
  }
  async function signOut(){
    clearTimeout(syncTimer);clearTimeout(maxSyncTimer);maxSyncTimer=null;
    try{await api('/api/session',{method:'DELETE'});}catch(e){}
    ownerActive=false;revision=0;lastConfirmed=null;localStorage.removeItem(VERIFIED);
    makeSavedStatus('Saved locally · Signed out');showToast('Cloud locked');
  }
  function mergeWorkspaces(local,remote){
    if(!remote||!Array.isArray(remote.notes))return normalize(local);
    const r=normalize(remote),merged=new Map();
    for(const n of r.notes)merged.set(n.id,n);
    for(const n of local.notes){
      const found=merged.get(n.id);
      if(!found || Date.parse(n.updatedAt)>=Date.parse(found.updatedAt))merged.set(n.id,n);
    }
    const localFoldersWin=Date.parse(local.foldersUpdatedAt)>=Date.parse(r.foldersUpdatedAt);
    const folders=localFoldersWin?local.folders:r.folders;
    const foldersUpdatedAt=Date.parse(local.foldersUpdatedAt)>=Date.parse(r.foldersUpdatedAt)?local.foldersUpdatedAt:r.foldersUpdatedAt;
    const orgLocal=Date.parse(local.organizationUpdatedAt||'')>=Date.parse(r.organizationUpdatedAt||'');
    const org=orgLocal?local:r;
    return normalize({version:3,notes:[...merged.values()],folders,foldersUpdatedAt,
      folderParents:org.folderParents,folderOrder:org.folderOrder,noteOrder:org.noteOrder,folderTrash:org.folderTrash,
      organizationUpdatedAt:org.organizationUpdatedAt,updatedAt:
      Date.parse(local.updatedAt)>Date.parse(r.updatedAt)?local.updatedAt:r.updatedAt});
  }
  function scheduleSync(){
    if(!ownerActive){makeSavedStatus('Saved locally · Unlock cloud');return;}
    makeSavedStatus('Saving…');clearTimeout(syncTimer);
    // Debounce ordinary keystrokes; bound delay also saves during uninterrupted typing.
    syncTimer=setTimeout(()=>pushCloud(),SWAP_DELAY);
    if(!maxSyncTimer)maxSyncTimer=setTimeout(()=>{
      maxSyncTimer=null;clearTimeout(syncTimer);pushCloud();
    },6500);
  }
  async function pushCloud(){
    if(!ownerActive)return false;
    if(syncing){requestedSync=true;return false;}
    syncing=true;clearTimeout(syncTimer);clearTimeout(maxSyncTimer);maxSyncTimer=null;makeSavedStatus('Syncing…');let ok=false;
    try{
      for(let attempt=0;attempt<3;attempt++){
        const remote=await api('/api/vault');
        revision=remote.revision||0;
        flushEditorInput();
        const snapshot=mergeWorkspaces(state,remote.workspace);
        const payload={revision,workspace:snapshot};
        try{
          const uploaded=await api('/api/vault',{method:'PUT',body:JSON.stringify(payload)});
          const verified=await api('/api/vault');
          if(verified.revision!==uploaded.revision || JSON.stringify(verified.workspace)!==JSON.stringify(snapshot))
            throw Error('Cloud read-back did not match the saved workspace');
          flushEditorInput();
          const changedWhileSaving=state.updatedAt!==snapshot.updatedAt;
          state=mergeWorkspaces(state,snapshot);
          try{localStorage.setItem(STORE,JSON.stringify(state));}catch(e){}
          revision=uploaded.revision;
          dirty=changedWhileSaving;
          lastConfirmed={owner:true,at:stamp(),revision};
          localStorage.setItem(VERIFIED,JSON.stringify(lastConfirmed));
          makeSavedStatus(dirty?'Saving…':'Saved to cloud');ok=true;
          // Object removal happens only after the new D1 vault is verified.
          void flushAssetCleanup();
          if(!isEditing)renderAll();break;
        }catch(e){if(e.status!==409||attempt===2)throw e;}
      }
    }catch(e){
      makeSavedStatus('Offline · saved locally');
      console.warn('Cloud sync not verified',e);
    }finally{
      syncing=false;
      if(requestedSync || (ok&&dirty)){requestedSync=false;scheduleSync();}
      updateCloudUI();
    }
    return ok;
  }
  async function pullCloud(){
    if(!ownerActive)return false;
    if(dirty)return pushCloud();
    if(syncing){requestedSync=true;return false;}
    syncing=true;makeSavedStatus('Checking cloud…');
    try{
      const response=await api('/api/vault');
      revision=response.revision||0;
      flushEditorInput();
      if(response.workspace){
        const merged=pristine?normalize(response.workspace):mergeWorkspaces(state,response.workspace);
        if(JSON.stringify(merged.notes)!==JSON.stringify(state.notes)||JSON.stringify(merged.folders)!==JSON.stringify(state.folders)||JSON.stringify(merged.folderParents)!==JSON.stringify(state.folderParents)||JSON.stringify(merged.folderOrder)!==JSON.stringify(state.folderOrder)||JSON.stringify(merged.noteOrder)!==JSON.stringify(state.noteOrder)||JSON.stringify(merged.folderTrash)!==JSON.stringify(state.folderTrash)){
          state=merged;pristine=false;localStorage.setItem(STORE,JSON.stringify(state));
          if(!isEditing)renderAll();
          dirty=JSON.stringify(merged)!==JSON.stringify(response.workspace);
        }
      }else dirty=true;
      if(!dirty){
        lastConfirmed={owner:true,at:stamp(),revision};
        localStorage.setItem(VERIFIED,JSON.stringify(lastConfirmed));
      }
      makeSavedStatus(dirty?'Saving…':'Saved to cloud');
      return true;
    }catch(e){makeSavedStatus('Offline · saved locally');console.warn(e);return false;}
    finally{
      syncing=false;if(dirty||requestedSync){requestedSync=false;scheduleSync();}
      updateCloudUI();
    }
  }
  async function syncNow(){
    if(!ownerActive){settingsOpen();$('auth-feedback').textContent='Unlock your private vault to sync.';return;}
    clearTimeout(syncTimer);
    const ok=dirty?await pushCloud():await pullCloud();
    $('auth-feedback').textContent=ok?'Cloud checked successfully.':'Cloud not verified. Your notes are saved on this device.';
    showToast(ok?'Cloud sync complete':'Saved locally · Cloud unavailable');
  }
  function settingsOpen(){
    closePanels();$('auth-feedback').textContent='';
    updateCloudUI();$('settings-modal').showModal();
  }
  function bindDelegation(){
    $('quick-links').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(b){if(!isIosLayout())selectDesktopFolder(b.dataset.filter);else setFilter(b.dataset.filter);}});
    $('trash-link').addEventListener('click',()=>{if(!isIosLayout())selectDesktopFolder('trash');else setFilter('trash');});
    const sidebar=$('sidebar'),folderList=$('folder-list');
    const clearDragHints=()=>{
      sidebar.querySelectorAll('.dragging,.drop-before,.drop-after,.drop-inside,.drop-pin,.drop-trash').forEach(x=>x.classList.remove('dragging','drop-before','drop-after','drop-inside','drop-pin','drop-trash'));
      clearTimeout(dragHoverTimer);dragHoverTimer=null;dragTarget=null;
    };
    const hoveredTarget=e=>{
      const row=e.target.closest('[data-drag-folder]'),
        group=e.target.closest('[data-drop-folder]'),
        note=e.target.closest('[data-drag-note]'),
        inbox=e.target.closest('[data-drop-folder="Inbox"]'),
        pinned=e.target.closest('#pinned-drop-area,#folder-list'),
        trash=e.target.closest('#trash-link');
      if(trash)return {node:trash,type:'trash',id:'Trash'};
      if(row)return {node:row,type:'folder',id:row.dataset.dragFolder,pinned:!!row.closest('#folder-list')};
      if(group)return {node:group,type:'folder',id:group.dataset.dropFolder};
      if(note)return {node:note,type:'note',id:note.dataset.dragNote};
      if(inbox)return {node:inbox,type:'folder',id:'Inbox'};
      if(pinned)return {node:pinned,type:'pin',id:'Pinned'};
      return null;
    };
    function getDragLocation(event,target){
      const bounds=target.node.getBoundingClientRect(),ratio=(event.clientY-bounds.top)/Math.max(1,bounds.height);
      if(target.type==='pin')return 'pin';
      if(target.type==='trash')return 'trash';
      if(draggedItem?.type==='note'){
        if(target.type==='folder')return 'inside';
        return ratio<.5?'before':'after';
      }
      if(target.type==='note')return null;
      if(target.id==='Inbox')return 'inside';
      return ratio<.25?'before':ratio>.75?'after':'inside';
    }
    function validDrop(target,placement){
      if(!draggedItem||!placement||!target)return false;
      if(draggedItem.type==='folder'){
        if(target.type==='pin')return state.folders.includes(draggedItem.id);
        if(target.type!=='folder'||target.id===draggedItem.id)return false;
        if(target.id!=='Inbox'&&folderDescends(target.id,draggedItem.id))return false;
        if(placement!=='inside'&&target.id==='Inbox')return false;
        return true;
      }
      const source=findNote(draggedItem.id);
      if(!source||source.purged)return false;
      if(target.type==='trash')return !source.deleted;
      return target.type==='folder'||(target.type==='note'&&target.id!==draggedItem.id);
    }
    function moveFolder(name,destination,placement){
      if(!state.folders.includes(name)||(!state.folders.includes(destination)&&destination!=='Inbox'))return false;
      if(name===destination||folderDescends(destination,name))return false;
      const parent=placement==='inside'?(destination==='Inbox'?null:destination):folderParent(destination);
      if(parent===name||folderDescends(parent,name))return false;
      state.folderParents={...state.folderParents};
      if(parent)state.folderParents[name]=parent;else delete state.folderParents[name];
      const order=state.folderOrder.filter(x=>x!==name);
      if(placement==='inside'){
        const after=order.indexOf(destination);
        order.splice(after<0?order.length:after+1,0,name);
        collapsedPinnedFolders.delete(destination);
      }else{
        const at=order.indexOf(destination);
        order.splice(at<0?order.length:at+(placement==='after'?1:0),0,name);
      }
      state.folderOrder=order;
      // A structural move never pins anything. Only Pin or drag to Pinned does.
      markOrganizationChanged();saveUi();renderSidebar();
      return true;
    }
    function moveNote(noteId,destination,placement='inside'){
      const note=findNote(noteId);if(!note||note.purged)return false;
      const targetNote=placement==='before'||placement==='after'?findNote(destination):null;
      const folder=targetNote?targetNote.folder:destination;
      if(folder!=='Inbox'&&!state.folders.includes(folder))return false;
      const destinationNotes=sortFolderNotes(visible().filter(n=>n.folder===folder&&n.id!==noteId),folder).map(n=>n.id);
      if(targetNote){
        const index=destinationNotes.indexOf(destination);
        if(index<0)return false;
        destinationNotes.splice(index+(placement==='after'?1:0),0,noteId);
      }else destinationNotes.unshift(noteId);
      state.noteOrder={...state.noteOrder};
      for(const [key,ids] of Object.entries(state.noteOrder))state.noteOrder[key]=ids.filter(id=>id!==noteId);
      state.noteOrder[folder]=destinationNotes;
      if(note.folder!==folder||note.deleted||note.archived){
        note.folder=folder;note.deleted=false;note.archived=false;note.updatedAt=stamp();
      }
      notesCollapsed=false;collapsedGroups.delete(folder);showAllGroups.add(folder);
      if(filter.startsWith('folder:')&&filter.slice(7)!==folder)filter='all';
      markOrganizationChanged();saveUi();renderAll();
      return true;
    }
    sidebar.addEventListener('dragstart',e=>{
      const folder=e.target.closest('[data-drag-folder]'),note=e.target.closest('[data-drag-note]');
      if(!folder&&!note)return;
      if(folder&&e.target.closest('[data-rename-folder],[data-toggle-pin]')){e.preventDefault();return;}
      draggedItem=folder?{type:'folder',id:folder.dataset.dragFolder}:{type:'note',id:note.dataset.dragNote};
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain',draggedItem.type+':'+draggedItem.id);
      requestAnimationFrame(()=>(folder||note).classList.add('dragging'));
    });
    sidebar.addEventListener('dragover',e=>{
      if(!draggedItem)return;
      const target=hoveredTarget(e),placement=target&&getDragLocation(e,target);
      if(!validDrop(target,placement)){sidebar.querySelectorAll('.drop-before,.drop-after,.drop-inside,.drop-pin,.drop-trash').forEach(x=>x.classList.remove('drop-before','drop-after','drop-inside','drop-pin','drop-trash'));return;}
      e.preventDefault();e.dataTransfer.dropEffect='move';
      const signature=target.type+':'+target.id+':'+placement;
      if(dragTarget!==signature){
        clearTimeout(dragHoverTimer);dragHoverTimer=null;
        dragTarget=signature;

      }
      sidebar.querySelectorAll('.drop-before,.drop-after,.drop-inside,.drop-pin,.drop-trash').forEach(x=>x.classList.remove('drop-before','drop-after','drop-inside','drop-pin','drop-trash'));
      target.node.classList.add('drop-'+placement);
    });
    sidebar.addEventListener('drop',e=>{
      if(!draggedItem)return;
      const target=hoveredTarget(e),placement=target&&getDragLocation(e,target);
      if(!validDrop(target,placement)){draggedItem=null;clearDragHints();return;}
      e.preventDefault();
      const dragged=draggedItem;draggedItem=null;clearDragHints();
      let success=false;
      if(target.type==='pin'&&dragged.type==='folder'){
        pinnedFolders=pinnedFolders.filter(f=>f!==dragged.id);
        pinnedFolders.push(dragged.id);
        saveUi();renderSidebar();success=true;
      }else if(target.type==='trash'&&dragged.type==='note'){
        const note=findNote(dragged.id);
        if(note&&!note.deleted&&!note.purged){
          note.deleted=true;note.updatedAt=stamp();
          tabs=tabs.filter(id=>id!==note.id);
          if(selected===note.id)selected=visible()[0]?.id||null;
          if(activeTab===note.id)activeTab=tabs.at(-1)||selected;
          persist();saveUi();renderAll();success=true;
        }
      }else if(target.type==='folder'&&target.pinned&&placement!=='inside'&&dragged.type==='folder'){
        const next=pinnedFolders.filter(f=>f!==dragged.id);
        const index=next.indexOf(target.id);
        if(index>=0){next.splice(index+(placement==='after'?1:0),0,dragged.id);pinnedFolders=next;saveUi();renderSidebar();success=true;}
      }else{
        success=dragged.type==='folder'?moveFolder(dragged.id,target.id,placement):moveNote(dragged.id,target.id,placement);
      }
      if(success){skipClickUntil=Date.now()+250;showToast(target.type==='pin'?'Folder pinned':target.type==='trash'?'Moved to Trash':dragged.type==='folder'?'Folder organized':'Note moved');}
    });
    sidebar.addEventListener('dragend',()=>{draggedItem=null;clearDragHints();});
    folderList.addEventListener('click',async e=>{
      if(Date.now()<skipClickUntil)return;
      const toggle=e.target.closest('[data-toggle-pin]');
      if(toggle){const folder=toggle.dataset.togglePin;
        if(collapsedPinnedFolders.has(folder))collapsedPinnedFolders.delete(folder);
        else collapsedPinnedFolders.add(folder);
        saveUi();renderSidebar();return;
      }
      const rename=e.target.closest('[data-rename-folder]');
      if(rename){
        const folder=rename.dataset.renameFolder;
        const result=await ask('Rename folder','Folder name',folder);
        if(result!==null)folderRename(folder,result.trim());return;
      }
      const b=e.target.closest('[data-folder]');if(b)openFolder(b.dataset.folder);
    });
    $('folder-view').addEventListener('click',e=>{
      const card=e.target.closest('[data-folder-note]');
      if(card){openNote(card.dataset.folderNote);return;}
      const add=e.target.closest('[data-new-in-folder]');
      if(add)newNote(add.dataset.newInFolder);
    });
    $('note-list').addEventListener('click',e=>{
      if(Date.now()<skipClickUntil)return;
      const restore=e.target.closest('[data-restore-folder]');if(restore){runAction('folder-restore',{folder:restore.dataset.restoreFolder});return;}
      const group=e.target.closest('[data-group-toggle]');
      if(group){const name=group.dataset.groupToggle;
        if(!isIosLayout()&&!e.target.closest('svg')){selectDesktopFolder(name);return;}
        if(collapsedGroups.has(name))collapsedGroups.delete(name);else collapsedGroups.add(name);
        saveUi();renderSidebar();return;
      }
      const showAll=e.target.closest('[data-show-group]');
      if(showAll){const folder=showAll.dataset.showGroup;
        if(showAllGroups.has(folder))showAllGroups.delete(folder);else showAllGroups.add(folder);
        saveUi();renderSidebar();return;
      }
      const b=e.target.closest('[data-note-id]');if(b)openNote(b.dataset.noteId);
    });
    $('toggle-notes-list').addEventListener('click',e=>{
      if(!isIosLayout()&&!e.target.closest('svg')){notesCollapsed=false;selectDesktopFolder('Inbox');return;}
      if(filter==='trash'){filter='all';notesCollapsed=false;}
      else notesCollapsed=!notesCollapsed;
      saveUi();renderSidebar();
    });
    $('open-tabs').addEventListener('click',e=>{
      const close=e.target.closest('[data-close-tab]');if(close){closeTab(close.dataset.closeTab);return;}
      const tab=e.target.closest('[data-tab]');if(tab)openTab(tab.dataset.tab);
    });
    // A custom in-app context menu replaces the browser menu throughout the workspace.
    // Shift + right-click remains available for native browser spelling suggestions.
    document.addEventListener('contextmenu',e=>{
      if(e.shiftKey)return;
      if(e.target.closest('.modal,.menu-popover,.style-popover'))return;
      if(!e.target.closest('.app-shell'))return;
      e.preventDefault();
      const restoredFolder=e.target.closest('[data-restore-folder]');
      if(restoredFolder){
        showMenu(e.clientX,e.clientY,deletedFolderOptions(),{folder:restoredFolder.dataset.restoreFolder});
        return;
      }
      const folder=e.target.closest('[data-folder],[data-rename-folder],[data-group-toggle]');
      const trash=e.target.closest('[data-filter="trash"],#trash-link');
      const editor=e.target.closest('#rich-editor,#note-title');
      const note=editor?null:e.target.closest('[data-note-id],[data-tab],[data-folder-note],[data-desktop-note],[data-ios-note]');
      if(trash){showMenu(e.clientX,e.clientY,trashOptions(),{});return;}
      if(folder){const name=folder.dataset.folder||folder.dataset.renameFolder||folder.dataset.groupToggle;
        showMenu(e.clientX,e.clientY,folderOptions(name),{folder:name});return;}
      if(note){const id=note.dataset.noteId||note.dataset.tab||note.dataset.folderNote||note.dataset.desktopNote||note.dataset.iosNote;
        if(isFolderTab(id)){showMenu(e.clientX,e.clientY,folderOptions(id.slice(7)),{folder:id.slice(7)});return;}
        const n=findNote(id);if(n)showMenu(e.clientX,e.clientY,noteOptions(n),{id});return;}
      if(editor){
        const codeBlock=e.target.closest('#rich-editor pre[data-code-block]');
        if(codeBlock){showMenu(e.clientX,e.clientY,codeOptions(),{codeBlock});return;}
        const cell=e.target.closest('#rich-editor td,#rich-editor th');
        if(cell){showMenu(e.clientX,e.clientY,tableOptions(),{cell});return;}
        const figure=e.target.closest('figure[data-asset-id]');
        if(figure){showMenu(e.clientX,e.clientY,[{ico:'file',label:'Open / download attachment',action:'asset-open'},
          ...(figure.dataset.kind==='image'?[{ico:'arrow',label:'Smaller image',action:'asset-shrink'},{ico:'arrow',label:'Larger image',action:'asset-grow'}]:[])],
          {figure,assetId:figure.dataset.assetId,assetName:figure.dataset.name});return;}
        const input=editor.id==='note-title',start=input?editor.selectionStart:null,end=input?editor.selectionEnd:null;
        if(!input)saveSelection();
        const sel=window.getSelection(),hasRange=!!(sel?.rangeCount&&editor.contains(sel.anchorNode)&&editor.contains(sel.focusNode));
        const selectionText=input?editor.value.slice(start,end):(hasRange?sel.toString():'');
        const point=findPointWord(e,editor);
        const suggestions=spellingSuggestions(point.spellWord||'');
        showMenu(e.clientX,e.clientY,editorOptions(!!selectionText,suggestions,point.spellWord||''),{id:selected,input,start,end,selectionText,...point,suggestions});return;
      }
      if(e.target.closest('.desktop-tabbar')){showMenu(e.clientX,e.clientY,tabBlankOptions(),{id:selected});return;}
      showMenu(e.clientX,e.clientY,appOptions(),{id:selected});
    });
    const pressStart=e=>{
      if(e.pointerType==='mouse')return;
      const target=e.target.closest('[data-restore-folder],[data-folder],[data-note-id],[data-tab],[data-desktop-note],[data-ios-note],[data-filter="trash"],#trash-link');
      const tableCell=e.target.closest('#rich-editor td,#rich-editor th');
      const codeBlock=e.target.closest('#rich-editor pre[data-code-block]');
      if(!target&&!tableCell&&!codeBlock)return;
      clearTimeout(longTimer);
      longTimer=setTimeout(()=>{
        if(tableCell)showMenu(e.clientX,e.clientY,tableOptions(),{cell:tableCell});
        else if(codeBlock)showMenu(e.clientX,e.clientY,codeOptions(),{codeBlock});
        else if(target.dataset.restoreFolder)showMenu(e.clientX,e.clientY,deletedFolderOptions(),{folder:target.dataset.restoreFolder});
        else if(target.dataset.filter==='trash'||target.id==='trash-link')showMenu(e.clientX,e.clientY,trashOptions(),{});
        else if(target.dataset.folder)showMenu(e.clientX,e.clientY,folderOptions(target.dataset.folder),{folder:target.dataset.folder});
        else if(target.dataset.noteId||target.dataset.tab||target.dataset.desktopNote||target.dataset.iosNote){
          const id=target.dataset.noteId||target.dataset.tab||target.dataset.desktopNote||target.dataset.iosNote,n=findNote(id);
          if(isFolderTab(id))showMenu(e.clientX,e.clientY,folderOptions(id.slice(7)),{folder:id.slice(7)});
          else if(n)showMenu(e.clientX,e.clientY,noteOptions(n),{id});
        }
        skipClickUntil=Date.now()+650;navigator.vibrate?.(12);
      },520);
    };
    document.addEventListener('pointerdown',pressStart);
    ['pointerup','pointercancel','pointermove','scroll'].forEach(type=>document.addEventListener(type,()=>clearTimeout(longTimer),{passive:true}));
    $('context-menu').addEventListener('click',e=>{
      const b=e.target.closest('[data-menu-action]');if(b)runAction(b.dataset.menuAction,menuContext);
    });
    document.addEventListener('pointerdown',e=>{
      if(!e.target.closest('#context-menu')&&!e.target.closest('#more-button'))hideContext();
      if(!e.target.closest('#style-menu,#style-picker'))hideStyleMenu();
      if(!e.target.closest('#paint-menu,#text-color-picker,#highlight-picker'))hidePaintMenu();
    });
  }
  // Native contenteditable hit-testing frequently snaps clicks on blank space
  // back to an older paragraph, especially after noneditable media figures.
  function handleEditorBlankPointer(event,editor){
    if(event.button!==0||!current()||event.target.closest('figure,pre,table,a,button,[data-checkbox]'))return;
    const gallery=event.target.closest('[data-asset-gallery="1"]');
    if(gallery&&editor.contains(gallery)){
      if(event.target!==gallery)return;
      const figures=[...gallery.children].filter(n=>n.matches('figure[data-kind="image"]'));
      if(!figures.length)return;
      // A click in the vertical gap between wrapped images means a new text line.
      const split=figures.findIndex((figure,i)=>i>0&&
        event.clientY>figures[i-1].getBoundingClientRect().bottom+2&&
        event.clientY<figure.getBoundingClientRect().top-2);
      if(split>0){
        const later=document.createElement('div');later.dataset.assetGallery='1';
        figures.slice(split).forEach(f=>later.append(f));
        const p=document.createElement('p');p.append(document.createElement('br'));
        gallery.insertAdjacentElement('afterend',p);p.insertAdjacentElement('afterend',later);
        event.preventDefault();editor.focus({preventScroll:true});placeCaretIn(p);
        onEditorInput();return;
      }
      const index=figures.findIndex(f=>{
        const r=f.getBoundingClientRect();
        return event.clientY<r.top-3||
          (event.clientY<=r.bottom+3&&event.clientX<r.left+r.width/2);
      });
      event.preventDefault();editor.focus({preventScroll:true});
      const range=document.createRange(),sel=window.getSelection();
      range.setStart(gallery,index<0?gallery.childNodes.length:index);range.collapse(true);
      sel.removeAllRanges();sel.addRange(range);saveSelection();return;
    }
    if(event.target!==editor)return; // text and empty paragraphs retain native selection
    const y=event.clientY;
    if(y<editor.getBoundingClientRect().top)return;
    const children=[...editor.children];
    if(!children.length)return;
    let after=children.find(el=>el.getBoundingClientRect().top>y);
    if(after===children[0])after=children[1]||null;
    let paragraph=null,changed=false;
    if(after){
      const prev=after.previousElementSibling;
      if(prev?.matches('p')&&y<=prev.getBoundingClientRect().bottom+4)paragraph=prev;
      else{
        paragraph=document.createElement('p');paragraph.append(document.createElement('br'));
        editor.insertBefore(paragraph,after);changed=true;
      }
    }else{
      const last=editor.lastElementChild;
      if(last?.matches('p')&&!last.textContent.trim())paragraph=last;
      else{
        paragraph=document.createElement('p');paragraph.append(document.createElement('br'));
        editor.append(paragraph);changed=true;
      }
      // Make an otherwise empty lower editor area directly clickable.
      // Limit created lines to avoid accidentally filling the note with huge gaps.
      let count=0;
      while(paragraph.getBoundingClientRect().top<y-18&&count++<28){
        const p=document.createElement('p');p.append(document.createElement('br'));
        paragraph.insertAdjacentElement('afterend',p);paragraph=p;changed=true;
      }
    }
    if(!paragraph)return;
    event.preventDefault();editor.focus({preventScroll:true});placeCaretIn(paragraph);
    if(changed)onEditorInput();
  }

  function bindDesktopCaret(editor){
    const desktop=window.matchMedia('(any-pointer: fine)');
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const scroller=$('editor-scroll');
    const caret=document.createElement('span');
    caret.hidden=true;
    caret.setAttribute('aria-hidden','true');
    Object.assign(caret.style,{
      position:'fixed',top:'0',left:'0',width:'2px',background:'var(--ink, currentColor)',
      pointerEvents:'none',zIndex:'2'
    });
    document.body.append(caret);
    const blink=caret.animate([
      {opacity:1,easing:'step-end'},{opacity:0,offset:0.5},{opacity:0}
    ],{duration:1000,iterations:Infinity});
    blink.cancel();
    let frame=null,composing=false,restartBlink=false,lastPosition='';

    function hide(){
      if(caret.hidden)return;
      caret.hidden=true;
      editor.style.caretColor='';
      blink.cancel();
      lastPosition='';
    }
    function draw(){
      frame=null;
      const selection=window.getSelection();
      if(!desktop.matches||composing||!document.hasFocus()||
        !editor.contains(document.activeElement)||!selection?.rangeCount||
        !selection.isCollapsed||!editor.contains(selection.anchorNode)){
        hide();return;
      }
      const rect=selection.getRangeAt(0).getClientRects()[0];
      if(!rect?.height){hide();return;}
      const bounds=scroller.getBoundingClientRect();
      const top=Math.max(rect.top,bounds.top);
      const bottom=Math.min(rect.bottom,bounds.bottom);
      if(bottom<=top||rect.left<bounds.left||rect.left+2>bounds.right){hide();return;}

      const position='translate('+rect.left+'px,'+top+'px)';
      caret.style.transform=position;
      caret.style.height=(bottom-top)+'px';
      if(caret.hidden){
        caret.hidden=false;
        editor.style.caretColor='transparent';
      }
      if(reducedMotion.matches)blink.cancel();
      else if(restartBlink||position!==lastPosition||blink.playState==='idle'){
        blink.currentTime=0;
        blink.play();
      }
      lastPosition=position;
      restartBlink=false;
    }
    function schedule(restart=false){
      restartBlink=restartBlink||restart;
      if(frame===null)frame=requestAnimationFrame(draw);
    }
    editor.addEventListener('focus',()=>schedule(true));
    editor.addEventListener('blur',hide);
    editor.addEventListener('input',()=>schedule(true));
    editor.addEventListener('compositionstart',()=>{composing=true;hide();});
    editor.addEventListener('compositionend',()=>{composing=false;schedule(true);});
    document.addEventListener('selectionchange',()=>{if(editor.contains(document.activeElement))schedule();});
    document.addEventListener('scroll',()=>{if(editor.contains(document.activeElement))schedule();},{capture:true,passive:true});
    window.addEventListener('resize',()=>schedule(),{passive:true});
    window.addEventListener('blur',hide);
    window.addEventListener('focus',()=>schedule(true));
    desktop.addEventListener('change',()=>schedule(true));
    reducedMotion.addEventListener('change',()=>schedule(true));
  }

  function bindRichText(){
    const editor=$('rich-editor');
    let codeComposing=false,codeHighlightTimer=null;
    const activeCode=e=>{
      const anchor=window.getSelection()?.anchorNode;
      return (anchor?.nodeType===1?anchor:anchor?.parentElement)?.closest?.('pre[data-code-block]>code')||
        e?.target?.closest?.('pre[data-code-block]>code')||null;
    };
    bindDesktopCaret(editor);
    editor.addEventListener('pointerdown',e=>handleEditorBlankPointer(e,editor));
    editor.addEventListener('compositionstart',()=>{
      codeComposing=true;
      clearTimeout(codeHighlightTimer);
    });
    editor.addEventListener('paste',e=>{
      const code=activeCode(e);if(!code)return;
      const text=e.clipboardData?.getData('text/plain');if(typeof text!=='string')return;
      e.preventDefault();
      document.execCommand('insertText',false,text.replace(/\r\n?/g,'\n'));
      highlightCodeLive(code);onEditorInput();
    });
    editor.addEventListener('beforeinput',e=>{
      const code=activeCode(e);
      if(code&&!e.isComposing&&(e.inputType==='insertParagraph'||e.inputType==='insertLineBreak')){
        e.preventDefault();
        document.execCommand('insertText',false,'\n');
        highlightCodeLive(code);onEditorInput();return;
      }
      autoCorrectOnSpace(e,editor);
    });
    editor.addEventListener('input',e=>{
      const code=activeCode(e);
      clearTimeout(codeHighlightTimer);
      if(code&&!e.isComposing&&!codeComposing){
        codeHighlightTimer=setTimeout(()=>{
          if(activeCode()===code)highlightCodeLive(code);
        },140);
      }
      onEditorInput();
    });
    editor.addEventListener('compositionend',()=>{
      codeComposing=false;
      const code=activeCode();
      if(code){highlightCodeLive(code);onEditorInput();}
    });
    editor.addEventListener('focusout',e=>{
      const code=e.target.closest('pre[data-code-block]>code');
      if(code)setTimeout(()=>{if(code.isConnected&&!code.contains(document.activeElement)){colorizeCode(code);onEditorInput();}},40);
    });
    [['attach-file',()=>{$('attachment-input').click();}],
     ['insert-table',insertTable],['insert-code',insertCodeBlock]].forEach(([id,cb])=>{
      $(id).addEventListener('pointerdown',event=>{
        if(id==='attach-file'){
          captureAttachmentInsertion();
          attachmentPointerCaptured=true;
        }
        if(event.pointerType!=='touch')event.preventDefault();
        saveSelection();
      });
      $(id).addEventListener('click',()=>{
        if(id==='attach-file'){
          if(!attachmentPointerCaptured)captureAttachmentInsertion();
          attachmentPointerCaptured=false;
        }
        cb();
      });
    });
    $('attachment-input').addEventListener('change',e=>insertAttachments([...e.target.files]));
    editor.addEventListener('click',async event=>{
      const codeAction=event.target.closest('[data-code-action]');
      if(codeAction){
        event.preventDefault();event.stopPropagation();
        const block=codeAction.closest('pre[data-code-block]');
        if(!block)return;
        if(codeAction.dataset.codeAction==='remove'){block.remove();onEditorInput();}
        else if(codeAction.dataset.codeAction==='copy'){
          try{
            await navigator.clipboard.writeText(block.querySelector('code')?.textContent||'');
            const label=codeAction.querySelector('.copy-feedback');
            if(label)label.textContent='Copied';
            codeAction.classList.add('is-copied');
            showToast('Copied');
            setTimeout(()=>{
              if(!codeAction.isConnected)return;
              codeAction.classList.remove('is-copied');
              if(label)label.textContent='Copy';
            },1400);
          }catch(e){showToast('Copy unavailable');}
        }
        return;
      }
      const action=event.target.closest('[data-asset-action]'),figure=action?.closest('figure[data-asset-id]');
      if(!action||!figure)return;
      event.preventDefault();event.stopPropagation();
      if(action.dataset.assetAction==='remove'){figure.remove();onEditorInput();return;}
      try{
        const url=await assetUrl(figure.dataset.assetId);
        const link=document.createElement('a');link.href=url;link.rel='noopener';link.download=figure.dataset.name||'attachment';
        link.click();
      }catch(error){showToast(error.message);}
    });
    // Invisible bottom-corner drag target: works with mouse, pencil and touch,
    // and persists the chosen image width in the existing note HTML.
    editor.addEventListener('pointerdown',event=>{
      const figure=event.target.closest('figure[data-asset-id][data-kind="image"]');
      if(!figure||event.target.closest('[data-asset-controls]'))return;
      const bounds=figure.getBoundingClientRect();
      if(event.clientX<bounds.right-28||event.clientY<bounds.bottom-28)return;
      if(event.pointerType==='mouse'&&event.button!==0)return;
      event.preventDefault();event.stopPropagation();
      const pointerId=event.pointerId,startX=event.clientX,startWidth=bounds.width;
      const maxWidth=Math.max(120,Math.min(900,editor.clientWidth-20));
      let changed=false;
      figure.classList.add('image-resizing');
      const move=e=>{
        if(e.pointerId!==pointerId||!figure.isConnected)return;
        const width=Math.round(Math.max(120,Math.min(maxWidth,startWidth+e.clientX-startX)));
        figure.style.width=width+'px';figure.dataset.width=String(width);changed=true;
      };
      const finish=e=>{
        if(e.pointerId!==pointerId)return;
        window.removeEventListener('pointermove',move);
        window.removeEventListener('pointerup',finish);
        window.removeEventListener('pointercancel',finish);
        figure.classList.remove('image-resizing');
        if(changed&&figure.isConnected)onEditorInput();
      };
      window.addEventListener('pointermove',move,{passive:true});
      window.addEventListener('pointerup',finish);
      window.addEventListener('pointercancel',finish);
    });
    editor.addEventListener('focus',()=>{isEditing=true;document.body.classList.add('editing');});
    editor.addEventListener('blur',()=>{isEditing=false;document.body.classList.remove('editing');commitEditor();});
    editor.addEventListener('paste',e=>{
      // Paste as plain text; rich formatting must be intentionally applied.
      e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));onEditorInput();
    });
    // Pointer events are the reliable activation path on desktop and touch.
    // Stop the contenteditable caret jumping onto a non-editable checkbox.
    let lastCheckboxPointer=null,lastCheckboxPointerTime=0;
    editor.addEventListener('pointerdown',e=>{
      if(e.target.closest('[data-checkbox]'))e.preventDefault();
    });
    editor.addEventListener('pointerup',e=>{
      const box=e.target.closest('[data-checkbox]');
      if(box){
        e.preventDefault();
        lastCheckboxPointer=box;lastCheckboxPointerTime=Date.now();
        toggleCheckbox(box);
      }
    });
    editor.addEventListener('keydown',e=>{
      if(e.target.closest('[data-checkbox]')){
        if(e.key===' '||e.key==='Enter'){e.preventDefault();toggleCheckbox(e.target.closest('[data-checkbox]'));}
        return;
      }
      const code=e.target.closest('pre[data-code-block]>code');
      if(code&&(e.key==='Tab'||e.key==='Enter')){
        e.preventDefault();document.execCommand('insertText',false,e.key==='Tab'?'  ':'\n');highlightCodeLive(code);onEditorInput();return;
      }
      if(headingEnter(e))return;
      checklistEnter(e);
    });
    editor.addEventListener('click',e=>{
      const checkbox=e.target.closest('[data-checkbox]');
      if(checkbox){
        e.preventDefault();e.stopPropagation();
        if(checkbox!==lastCheckboxPointer||Date.now()-lastCheckboxPointerTime>550)toggleCheckbox(checkbox);
        return;
      }
      const link=e.target.closest('a[data-note-id]');
      if(link && (e.metaKey||e.ctrlKey)){openNote(link.dataset.noteId);}
    });
    document.addEventListener('selectionchange',saveSelection);
    document.querySelectorAll('[data-command]').forEach(button=>{
      button.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')e.preventDefault();saveSelection();});
      button.addEventListener('click',()=>format(button.dataset.command));
    });
    $('style-picker').addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')e.preventDefault();saveSelection();});
    $('style-picker').addEventListener('click',event=>{
      hidePaintMenu();
      const trigger=event.currentTarget,menu=$('style-menu'),wasOpen=!menu.hidden;
      hideStyleMenu();
      if(wasOpen)return;
      menu.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      positionWritingMenu(menu,trigger);
      if(event.detail===0)menu.querySelector('button')?.focus({preventScroll:true});
    });
    $('style-menu').addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')e.preventDefault();});
    $('style-menu').addEventListener('click',e=>{
      const b=e.target.closest('[data-style]');if(!b)return;
      hideStyleMenu();format('style',b.dataset.style);
    });
    [['text-color-picker','ink'],['highlight-picker','mark']].forEach(([id,kind])=>{
      const button=$(id);
      button.addEventListener('pointerdown',e=>{
        if(e.pointerType!=='touch')e.preventDefault();
        saveSelection();
      });
      button.addEventListener('click',event=>{
        openPaintMenu(kind,button);
        if(event.detail===0&&!$('paint-menu').hidden)$('paint-menu').querySelector('button')?.focus({preventScroll:true});
      });
    });
    $('paint-menu').addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch')e.preventDefault();
    });
    $('paint-menu').addEventListener('click',e=>{
      const swatch=e.target.closest('[data-paint-index]'),clear=e.target.closest('[data-paint-clear]');
      if(!swatch&&!clear)return;
      const kind=$('paint-menu').dataset.kind;
      if(kind==='ink'&&swatch)format('foreColor',textColors[Number(swatch.dataset.paintIndex)]);
      if(kind==='mark')format('hiliteColor',clear?'transparent':markerColors[Number(swatch.dataset.paintIndex)]);
      hidePaintMenu();
    });
  }

  function bindDesktopNavigation(){
    $('desktop-note-search').addEventListener('input',e=>{desktopSearch=e.target.value;renderDesktopNotes();});
    $('desktop-notes-items').addEventListener('click',e=>{
      const restore=e.target.closest('[data-restore-folder]');if(restore){runAction('folder-restore',{folder:restore.dataset.restoreFolder});return;}
      const card=e.target.closest('[data-desktop-note]');if(card)openNote(card.dataset.desktopNote);
    });
    $('desktop-compose').addEventListener('click',()=>newNote());
    $('desktop-new-folder').addEventListener('click',()=>$('new-folder').click());
  }
  function bindIosNavigation(){
    const openHandler=e=>{
      const expand=e.target.closest('[data-ios-expand]');
      if(expand){
        const name=expand.dataset.iosExpand;
        if(iosExpanded.has(name))iosExpanded.delete(name);else iosExpanded.add(name);
        saveUi();renderIos();return;
      }
      const edit=e.target.closest('[data-ios-up],[data-ios-down]');
      if(edit){
        const name=edit.dataset.iosUp||edit.dataset.iosDown;
        const current=folderChildren(folderParent(name));
        const index=current.indexOf(name),offset=edit.hasAttribute('data-ios-up')?-1:1,target=current[index+offset];
        if(!target)return;
        const order=state.folderOrder,first=order.indexOf(name),second=order.indexOf(target);
        if(first<0||second<0)return;
        [order[first],order[second]]=[order[second],order[first]];
        markOrganizationChanged();renderAll();return;
      }
      const menu=e.target.closest('[data-ios-menu]');
      if(menu){
        const name=menu.dataset.iosMenu,rect=menu.getBoundingClientRect();
        showMenu(Math.max(8,rect.right-225),rect.bottom+6,folderOptions(name),{folder:name});return;
      }
      const open=e.target.closest('[data-ios-open]');
      if(open)iosGoToFolder(open.dataset.iosOpen);
    };
    $('ios-folder-groups').addEventListener('click',openHandler);
    $('ios-pinned-section').addEventListener('click',openHandler);
    $('ios-recent-notes').addEventListener('click',event=>{
      const button=event.target.closest('[data-recent-note]');
      if(button)openNote(button.dataset.recentNote);
    });
    $('ios-notes-groups').addEventListener('click',e=>{
      const restore=e.target.closest('[data-restore-folder]');if(restore){runAction('folder-restore',{folder:restore.dataset.restoreFolder});return;}
      const button=e.target.closest('[data-ios-note]');if(button)openNote(button.dataset.iosNote);
    });
    $('ios-add-folder').addEventListener('click',()=>$('new-folder').click());
    $('ios-settings').addEventListener('click',settingsOpen);
    $('ios-edit-folders').addEventListener('click',()=>{
      iosEditMode=!iosEditMode;renderIos();
    });
    $('ios-back-folders').addEventListener('click',()=>{iosScreen='folders';iosSearchTerm='';$('ios-search').value='';renderIos();});
    $('ios-list-more').addEventListener('click',e=>{
      const folder=iosFolder,rect=e.currentTarget.getBoundingClientRect();
      const options=(folder==='Inbox'||folder==='all'||folder==='star'||folder==='trash')?[
        {ico:'plus',label:'New note',action:'new-note'},
        {ico:'folder',label:'New folder',action:'new-folder'},
        {divider:true},{ico:'palette',label:'Settings',action:'settings'}
      ]:folderOptions(folder);
      showMenu(Math.max(8,rect.right-234),rect.bottom+7,options,{folder});
    });
    $('ios-compose').addEventListener('click',()=>{
      const folder=iosScreen==='list'&&iosFolder!=='all'&&iosFolder!=='star'&&iosFolder!=='trash'&&
        (iosFolder==='Inbox'||state.folders.includes(iosFolder))?iosFolder:'Inbox';
      newNote(folder);
    });
    $('ios-search').addEventListener('input',e=>{
      iosSearchTerm=e.target.value;
      if(iosSearchTerm.trim()){iosFolder='all';iosScreen='list';}
      else if(iosScreen!=='list'){iosScreen='folders';}
      renderIos();
    });
    const phoneLayout=window.matchMedia('(max-width:760px)');
    compactLayout.addEventListener('change',()=>{renderIos();renderDesktopNotes();});
    phoneLayout.addEventListener('change',renderIos);
  }
  function navigationScrollers(){
    return [
      $('editor-scroll'),
      document.querySelector('.desktop-notes-scroll'),
      document.querySelector('.ios-folders-scroll'),
      document.querySelector('.ios-notes-scroll')
    ];
  }
  function saveNavigation(){
    flushEditorInput();
    scrollSnapshot={
      tab:activeTab,
      positions:navigationScrollers().map(element=>element?.scrollTop||0)
    };
    try{saveUi();}catch(e){console.warn('Could not save the current view',e);}
  }
  function init(){
    applyTheme();applyEditorWidth();renderAll();
    $('desktop-note-search').value=desktopSearch;
    $('ios-search').value=iosSearchTerm;
    if(Array.isArray(scrollSnapshot?.positions)){
      navigationScrollers().forEach((element,index)=>{
        if(element&&(index!==0||activeTab===scrollSnapshot.tab)){
          element.scrollTop=Math.max(0,Number(scrollSnapshot.positions[index])||0);
        }
      });
    }
    bindIosNavigation();bindDesktopNavigation();
    bindDelegation();bindRichText();
    $('new-note').addEventListener('click',()=>newNote());
    $('tab-new').addEventListener('click',()=>newNote());
    $('mobile-new').addEventListener('click',()=>newNote());
    $('new-folder').addEventListener('click',()=>createFolder());
    $('search').addEventListener('input',e=>{search=e.target.value;renderSidebar();if(!isIosLayout()){desktopSearch=e.target.value;$('desktop-note-search').value=e.target.value;renderDesktopNotes();}});
    $('open-sidebar').addEventListener('click',()=>openSidebar());
    $('mobile-title').addEventListener('click',()=>openSidebar());
    $('close-sidebar').addEventListener('click',closePanels);
    $('overlay').addEventListener('click',closePanels);
    $('editor-empty-compose').addEventListener('click',()=>newNote());
    $('editor-width').addEventListener('click',()=>{
      wideEditor=!wideEditor;
      applyEditorWidth();
      saveUi();
    });
    $('more-button').addEventListener('click',e=>{
      const r=$('more-button').getBoundingClientRect();
      showMenu(r.right-240,r.bottom+7,appOptions(),{id:selected});
    });
    document.querySelectorAll('[data-mobile]').forEach(b=>b.addEventListener('click',()=>{
      const action=b.dataset.mobile;
      if(action==='notes')openSidebar();
      else if(action==='star'){setFilter('star');openSidebar();}
      else if(action==='search')openSidebar(true);
      else if(action==='settings')settingsOpen();
    }));
    $('theme-toggle').addEventListener('click',toggleTheme);
    $('theme-grid').addEventListener('click',e=>{const button=e.target.closest('[data-pick-theme]');if(button)setTheme(button.dataset.pickTheme);});
    $('writing-font').addEventListener('change',e=>{writingFont=fontChoices.includes(e.target.value)?e.target.value:'system';localStorage.setItem(FONT,writingFont);applyTheme();showToast('Font updated');});
    $('font-size-down').addEventListener('click',()=>changeFontSize(-1));
    $('font-size-up').addEventListener('click',()=>changeFontSize(1));
    $('auto-correct').addEventListener('change',e=>{autoCorrect=e.target.checked;localStorage.setItem(AUTOCORRECT,autoCorrect?'on':'off');showToast(autoCorrect?'Auto-correct on':'Auto-correct off');});
    $('cloud-button').addEventListener('click',settingsOpen);
    $('settings-close').addEventListener('click',()=>$('settings-modal').close());
    $('sign-in').addEventListener('click',unlock);
    $('sign-out').addEventListener('click',signOut);
    $('sync-now').addEventListener('click',syncNow);
    $('export-all').addEventListener('click',exportAll);
    $('import-all').addEventListener('click',()=>$('import-file').click());
    $('import-file').addEventListener('change',e=>importAll(e.target.files?.[0]));
    $('action-ok').addEventListener('click',()=>finishAsk(true));
    $('action-cancel').addEventListener('click',()=>finishAsk(false));
    $('action-input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finishAsk(true);}});
    $('confirm-ok').addEventListener('click',()=>finishConfirm(true));
    $('confirm-cancel').addEventListener('click',()=>finishConfirm(false));
    $('action-dialog').addEventListener('cancel',e=>{e.preventDefault();finishAsk(false);});
    $('confirm-dialog').addEventListener('cancel',e=>{e.preventDefault();finishConfirm(false);});
    document.addEventListener('keydown',e=>{
      const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
      if(e.key==='Escape'){
        if(!$('style-menu').hidden)$('style-picker').focus({preventScroll:true});
        if(!$('paint-menu').hidden)$($('paint-menu').dataset.kind==='ink'?'text-color-picker':'highlight-picker').focus({preventScroll:true});
      }
      if(mod&&k==='n'){e.preventDefault();newNote();}
      if(mod&&k==='k'){e.preventDefault();openSidebar(true);}
      if(mod&&k==='s'){e.preventDefault();commitEditor();scheduleSync();showToast('Saved locally');}
      if(mod&&e.shiftKey&&k==='l'){e.preventDefault();toggleTheme();}
      if(e.key==='Escape')closePanels();
    });
    window.addEventListener('focus',()=>{if(ownerActive&&!dirty&&!isEditing)pullCloud();});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)saveNavigation();
      else if(ownerActive&&!dirty&&!isEditing)pullCloud();
    });
    window.addEventListener('pagehide',saveNavigation);
    setInterval(()=>{if(ownerActive&&!document.hidden&&!isEditing){if(dirty)pushCloud();else pullCloud();}},12000);
    setInterval(()=>{if(current())updateSummary();updateCloudUI();},30000);
    checkSession();
  }
  init();
})();