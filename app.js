const $=id=>document.getElementById(id)||document.createElement('div');
const fmt=(v,d=2)=>v==null||v===''||v==='***'?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:d});
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let data,cities=[],layers=[],indicatorRows=[],map,baseLayers={},activeLayers=new Map(),currentCity=null,asaRows=[],asaPage=0;
const spectral=['#2b83ba','#abdda4','#ffffbf','#fdae61','#d7191c'];
const pink=['#fff0f3','#ffc2d1','#ff8fab','#e75480','#ad1457'];
const blue=['#eff3ff','#c6dbef','#9ecae1','#4292c6','#084594'];
const chartColors={NAIN:'#247ba0',NACH:'#e07a32',income:'#d94f8b',literacy:'#3a9d8f',population:'#8064a2'};
async function init(){
 data=await (await fetch('data/catalog.json')).json();cities=data.cities;layers=data.layers;indicatorRows=data.indicators;
 renderStart();renderNav();renderTables();renderReview();renderArticles();renderAccess();renderMethods();setupMap();setupCharts();setupASA();setupImageModal();setupMetadataViewer();
}
function emphasizeKeywords(text){
 const terms=['Sintaxe Espacial','Análise Segmentar Angular','ASA','Road Centre Lines','RCL','NAIN','NACH','configuração espacial','morfologia urbana','dados sociodemográficos','geoprocessamento','geoinformação','QGIS','Python/OSMnx','DepthmapX','IBGE','Geoportal','equipamentos institucionais','renda','alfabetização'];
 const escaped=terms.sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
 return text.replace(new RegExp(`(${escaped})`,'gi'),'<strong class="key-highlight">$1</strong>');
}
function renderStart(){
 $('authorPhoto').src=data.authorPhoto;
 const bioParagraphs=data.bio.split(/\n\n/);
 const bioLabels={1:'FORMAÇÃO ACADÊMICA',2:'PESQUISA, PUBLICAÇÕES E ATUAÇÃO',4:'FORMAÇÃO COMPLEMENTAR E TRAJETÓRIA DE PESQUISA',6:'PESQUISA ATUAL',8:'ÁREAS DE INTERESSE'};
 const linkifyBio=t=>emphasizeKeywords(t).replace(/@arquiteturaeleitura/g,'<a class="bio-link" href="https://www.instagram.com/arquiteturaeleitura/" target="_blank" rel="noopener noreferrer">@arquiteturaeleitura</a>').replace(/(Instagram:\s*)(<a class="bio-link")/g,'$1$2');
 $('bioText').innerHTML=bioParagraphs.map((p,i)=>`${bioLabels[i]?`<h3 class="bio-subhead">${bioLabels[i]}</h3>`:''}<p>${linkifyBio(p)}</p>`).join('');
 const sections=data.research.split(/\n\n/);let html='';
 for(const block of sections){const heading=block.trim();if(['ABORDAGEM METODOLÓGICA','O GEOPORTAL'].includes(heading)){html+=`<h3 class="research-subhead">${heading}</h3>`;}else{html+=`<p>${emphasizeKeywords(block)}</p>`;}}
 $('researchText').innerHTML=html;
 document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{
   const panel=$(b.dataset.panel),wasOpen=!panel.hidden;
   document.querySelectorAll('.intro-expanded').forEach(x=>x.hidden=true);
   document.querySelectorAll('[data-panel]').forEach(x=>x.classList.remove('selected'));
   if(!wasOpen){panel.hidden=false;b.classList.add('selected');}
 });
}
function renderNav(){
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));
 document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>showView(b.dataset.goto));
 $('menuBtn').onclick=()=>$('nav').classList.toggle('open');
}
function showView(view){
 document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!=='view-'+view);
 document.querySelectorAll('nav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 $('nav').classList.remove('open');
 window.scrollTo({top:0,behavior:'auto'});
 if(view==='map'&&map)setTimeout(()=>map.invalidateSize(),80);
}
function renderTables(){
 let t='<thead><tr><th>Município</th><th>População (est. IBGE 2026)</th><th>Renda média (salários mínimos)</th><th>Alfabetização (%)</th><th>Origem/fundação</th></tr></thead><tbody>';
 for(const r of indicatorRows)t+=`<tr><td>${r.city}</td><td>${fmt(r.population,0)}</td><td>${fmt(r.income,3)}</td><td>${fmt(r.literacy,2)}%</td><td>${r.origin??'—'}</td></tr>`;
 $('generalTable').innerHTML=t+'</tbody>';
}
function renderGallery(){
 $('galleryGrid').innerHTML=data.images.filter(im=>im.kind!=='institution').map(im=>`<article class="gallery-card"><a href="${im.url}" class="preview-image" data-full-image="${im.url}" data-image-name="${im.name}"><img loading="lazy" src="${im.url}" alt="${im.name}"><div>${im.name}</div></a><a class="download-image" href="${im.url}" download>↓ Baixar imagem</a></article>`).join('');
}
function setupMetadataViewer(){
 const modal=$('metadataViewer'),open=$('openMetadataViewer'),close=$('closeMetadataViewer');
 const tabs=$('metadataSheetTabs'),desc=$('metadataSheetDescription'),table=$('metadataTableContainer'),search=$('metadataSearch'),count=$('metadataRowCount');
 if(!modal||!open||!close||!tabs||!table||!search)return;
 let workbook=null,active=0;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const render=()=>{
  if(!workbook||!workbook.sheets.length)return;
  const sheet=workbook.sheets[active];desc.textContent=sheet.description||sheet.title;
  tabs.innerHTML=workbook.sheets.map((sh,i)=>`<button type="button" role="tab" aria-selected="${i===active}" class="metadata-tab ${i===active?'active':''}" data-sheet-index="${i}">${esc(sh.title||sh.name)}</button>`).join('');
  const term=norm(search.value.trim());
  const filtered=sheet.rows.filter(row=>!term||row.some(cell=>norm(cell).includes(term)));
  count.textContent=`${filtered.length} de ${sheet.rows.length} registro(s)`;
  if(!sheet.headers.length){table.innerHTML='<p class="empty">Esta aba não possui colunas identificadas.</p>';return;}
  table.innerHTML=`<table class="metadata-data-table"><thead><tr>${sheet.headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${filtered.map(row=>`<tr>${sheet.headers.map((_,i)=>`<td>${esc(row[i]??'')||'—'}</td>`).join('')}</tr>`).join('')}</tbody></table>${filtered.length?'':'<p class="empty">Nenhum registro corresponde ao filtro informado.</p>'}`;
 };
 open.onclick=async()=>{
  try{if(!workbook)workbook=await (await fetch('data/metadados-viewer.json')).json();
   active=0;search.value='';render();modal.hidden=false;document.body.classList.add('metadata-viewer-open');
  }catch(err){console.error('Falha ao abrir metadados',err);alert('Não foi possível carregar a visualização dos metadados. Você ainda pode baixar a planilha Excel.');}
 };
 tabs.onclick=e=>{const b=e.target.closest('[data-sheet-index]');if(!b)return;active=Number(b.dataset.sheetIndex);search.value='';render();};
 search.oninput=render;
 const dismiss=()=>{modal.hidden=true;document.body.classList.remove('metadata-viewer-open');};
 close.onclick=dismiss;modal.onclick=e=>{if(e.target===modal)dismiss();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)dismiss();});
}
function setupImageModal(){
 const modal=$('imageModal'),img=$('imageModalContent'),download=$('imageModalDownload');
 document.addEventListener('click',e=>{
  const a=e.target.closest('a.preview-image');if(!a)return;
  e.preventDefault();img.src=a.dataset.fullImage;img.alt=a.dataset.imageName||'Imagem ampliada';
  download.href=a.dataset.fullImage;download.download=(a.dataset.imageName||'imagem').replace(/[^a-z0-9_-]+/gi,'_')+'.png';
  modal.hidden=false;document.body.classList.add('modal-open');
 });
 const close=()=>{modal.hidden=true;img.src='';document.body.classList.remove('modal-open');};
 modal.querySelector('.image-modal-close').onclick=close;
 modal.onclick=e=>{if(e.target===modal)close();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close();});
}
function renderReview(){
 const items=data.reviewImages||[];
 $('reviewGrid').innerHTML=items.map((im,i)=>`<article class="gallery-card review-card"><a href="${im.url}" class="preview-image" data-full-image="${im.url}" data-image-name="${im.name}"><img loading="lazy" src="${im.url}" alt="${im.name}"><div>${im.name}</div></a><a class="download-image" href="${im.url}" download>↓ Baixar imagem</a></article>`).join('');
}
const accessResources = [["Bases de dados e informações territoriais", "IBGE — Instituto Brasileiro de Geografia e Estatística", "https://www.ibge.gov.br/", "Instituto responsável pela produção e divulgação de informações estatísticas, geográficas, cartográficas e territoriais do Brasil.", "Consultar dados dos Censos Demográficos, população, renda, alfabetização, domicílios, limites municipais, setores censitários e outras informações socioeconômicas e territoriais. É uma das principais fontes oficiais para pesquisas urbanas e demográficas.", "database"], ["Bases de dados e informações territoriais", "MapBiomas", "https://brasil.mapbiomas.org/plataforma/", "Plataforma de mapeamento da cobertura e do uso da terra no Brasil, desenvolvida a partir de imagens de satélite e processamento de dados geoespaciais.", "Consultar, visualizar e baixar mapas históricos de cobertura e uso da terra, acompanhar a expansão das áreas urbanizadas e analisar transformações territoriais ao longo do tempo. Permite gerar estatísticas e comparar diferentes períodos.", "layers"], ["Bases de dados e informações territoriais", "OpenStreetMap (OSM)", "https://www.openstreetmap.org/#map=7/-8.885/-39.672", "Projeto colaborativo de mapeamento que disponibiliza uma base cartográfica mundial, construída e atualizada por seus usuários.", "Consultar e obter dados geográficos sobre ruas, edificações, equipamentos urbanos, limites, serviços e elementos da infraestrutura urbana. É especialmente útil para extração de redes viárias (Road Centre Lines – RCL), elaboração de mapas e análises configuracionais.", "map"], ["Bases de dados e informações territoriais", "Global Human Settlement Layer (GHSL)", "https://human-settlement.emergency.copernicus.eu/datasets.php", "Iniciativa da Comissão Europeia, vinculada ao programa Copernicus, que disponibiliza dados geoespaciais globais sobre a presença e a distribuição dos assentamentos humanos.", "Obter dados sobre áreas construídas, população, centros urbanos, densidade e expansão urbana em diferentes períodos. Permite análises comparativas da urbanização em escalas local, regional e global.", "globe"], ["Bases de dados e informações territoriais", "VGeo — DNIT", "https://servicos.dnit.gov.br/vgeo/", "Visualizador de informações geográficas do Departamento Nacional de Infraestrutura de Transportes (DNIT).", "Consultar informações georreferenciadas relacionadas à infraestrutura de transportes, especialmente à malha rodoviária federal. Possibilita visualizar bases espaciais e realizar consultas sobre a infraestrutura viária.", "route"], ["Bases de dados e informações territoriais", "Sistema Distrital de Informações Ambientais (SISDIA)", "https://sisdia.df.gov.br/", "Sistema público do Governo do Distrito Federal que reúne informações geoespaciais, indicadores e dados ambientais de diferentes órgãos e instituições.", "Consultar mapas, legislação, indicadores ambientais e dados territoriais do Distrito Federal. Permite visualizar informações em ambiente WebGIS e acessar bases geográficas para utilização em softwares como QGIS e ArcGIS.", "leaf"], ["Ferramentas de cartografia e análise geoespacial", "Overpass Turbo", "https://overpass-turbo.eu/", "Ferramenta de consulta e extração de dados geográficos da base OpenStreetMap, por meio de consultas utilizando a linguagem Overpass QL.", "Selecionar e baixar elementos específicos do território, como ruas, edificações, escolas, hospitais, praças e equipamentos urbanos. Permite delimitar áreas de interesse e exportar os resultados para utilização em softwares de geoprocessamento.", "filter"], ["Ferramentas de cartografia e análise geoespacial", "ArcGIS Living Atlas — Wayback Imagery", "https://livingatlas.arcgis.com/wayback/#mapCenter=-47.94959%2C-15.83321%2C16&mode=explore&active=32645", "Ferramenta de consulta ao arquivo histórico de imagens de satélite disponibilizadas no ArcGIS Living Atlas.", "Visualizar e comparar imagens de diferentes datas de uma mesma área, identificando transformações na paisagem, expansão da mancha urbana, alterações na ocupação do solo e mudanças na infraestrutura. É útil para análises temporais da transformação urbana.", "satellite"], ["Ferramentas para representação cartográfica e identidade visual", "ColorBrewer 2.0", "https://colorbrewer2.org/#type=sequential&scheme=BuGn&n=3", "Ferramenta desenvolvida para auxiliar na escolha de paletas de cores adequadas à representação cartográfica.", "Selecionar combinações cromáticas para mapas temáticos, considerando a natureza dos dados (sequenciais, divergentes ou qualitativos), o número de classes e critérios de acessibilidade visual e impressão. É especialmente útil na elaboração de mapas coropléticos e na representação de indicadores espaciais.", "palette"], ["Ferramentas para representação cartográfica e identidade visual", "Adobe Color", "https://color.adobe.com/br/create/image", "Ferramenta de criação e edição de paletas de cores da Adobe, com recurso de extração cromática a partir de imagens.", "Identificar cores predominantes em fotografias, mapas e referências visuais, gerar paletas personalizadas e obter códigos HEX e RGB. Pode auxiliar na definição da identidade visual do Geoportal e na padronização gráfica de mapas, painéis e apresentações.", "swatch"], ["Referências teóricas e produção científica", "Urbanidades", "https://urbanidades.arq.br/", "Portal dedicado à divulgação de reflexões, artigos e discussões sobre teoria e prática do Urbanismo, planejamento urbano e planos diretores, editado pelo professor Renato Saboya.", "Consultar textos sobre configuração espacial, Sintaxe Espacial, centralidades urbanas, segregação socioespacial, morfologia urbana, legislação urbanística e planejamento das cidades. É uma referência complementar para aprofundamento conceitual e metodológico.", "book-open"], ["Referências teóricas e produção científica", "Portal de Periódicos CAPES", "https://www.periodicos.capes.gov.br/", "Biblioteca virtual da Coordenação de Aperfeiçoamento de Pessoal de Nível Superior (CAPES), que reúne periódicos científicos, bases de dados e publicações nacionais e internacionais.", "Pesquisar artigos científicos, livros, teses, dissertações, normas técnicas e outras publicações acadêmicas. É um recurso importante para revisão bibliográfica, fundamentação teórica e levantamento do estado da arte. Parte do acervo depende de acesso institucional.", "library"], ["Referências teóricas e produção científica", "Segregation Wiki", "https://segregationwiki.cityscience.group/index.php/Main_Page", "Plataforma colaborativa internacional que organiza conceitos, definições e referências bibliográficas relacionados às diferentes formas de segregação.", "Investigar conceitos e abordagens sobre segregação socioespacial, identificar relações entre diferentes dimensões do fenômeno e localizar referências acadêmicas para pesquisas sobre desigualdades e organização espacial das cidades.", "book"], ["Ferramentas de análise da expansão urbana", "Classificação Cronológica da Área Construída — RM Recife", "https://rmrecife.github.io/#12/-7.2377/-35.8831", "Aplicação cartográfica interativa que apresenta a classificação cronológica das áreas construídas nas regiões metropolitanas de Recife, João Pessoa e Campina Grande.", "Visualizar a distribuição espacial e a evolução temporal das áreas urbanizadas, permitindo investigar padrões de expansão da ocupação urbana e comparar processos de crescimento entre diferentes territórios.", "clock"]];
function renderAccess(){
 const categories=[...new Set(accessResources.map(x=>x[0]))];
 $('accessFilters').innerHTML=`<button class="access-filter active" data-access-filter="Todas">Todas</button>`+categories.map(c=>`<button class="access-filter" data-access-filter="${c}">${c}</button>`).join('');
 const paint=filter=>{
  $('accessGrid').innerHTML=accessResources.filter(x=>filter==='Todas'||x[0]===filter).map(x=>`<article class="access-card"><div class="access-card-top"><span class="access-symbol">${x[5]==='database'?'▤':x[5]==='layers'?'▧':x[5]==='map'?'⌖':x[5]==='globe'?'◎':x[5]==='route'?'⇢':x[5]==='leaf'?'❋':x[5]==='filter'?'⌕':x[5]==='satellite'?'◉':x[5]==='palette'?'▦':x[5]==='swatch'?'◈':x[5]==='book-open'?'▤':x[5]==='library'?'▥':x[5]==='book'?'▣':'◷'}</span><span class="access-category">${x[0]}</span></div><h2>${x[1]}</h2><p><strong>O que é:</strong> ${x[3]}</p><p><strong>Para que serve:</strong> ${x[4]}</p><a class="access-link" href="${x[2]}" target="_blank" rel="noopener noreferrer">Acessar plataforma ↗</a></article>`).join('');
 };
 paint('Todas');
 document.querySelectorAll('[data-access-filter]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('[data-access-filter]').forEach(x=>x.classList.toggle('active',x===b));
  paint(b.dataset.accessFilter);
 });
}
function renderArticles(){
 $('articleGrid').innerHTML=(data.articles||[]).map(a=>`<article class="article-card"><span class="article-icon">PDF</span><div><strong>${a.name}</strong><small>Documento em PDF</small><div class="article-actions"><a href="${a.file}" target="_blank" rel="noopener">Abrir documento ↗</a><a href="${a.file}" download>↓ Baixar PDF</a></div></div></article>`).join('');
}
function renderMethods(){
 if(data.flowchart){const flow=$('flowchart');flow.src=data.flowchart;flow.onerror=()=>{flow.alt='Fluxograma metodológico indisponível.';flow.hidden=true;};}
 const sel=$('factSheetCity');
 if(sel){sel.innerHTML=cities.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');$('generateFactSheet').onclick=()=>generateMunicipalFactSheet(sel.value);}
}
function generateMunicipalFactSheet(cityId){
 const city=cities.find(c=>c.id===cityId),r=indicatorRows.find(x=>norm(x.city)===norm(city?.name));
 if(!city||!r)return;
 const cityLayers=layers.filter(l=>l.city===cityId);
 const findLayer=type=>cityLayers.find(l=>l.type===type);
 const roads=findLayer('roads'),nain=findLayer('nain'),municipality=findLayer('municipality');
 const institutionLayers=cityLayers.filter(l=>l.type==='institution');
 const photos=data.images.filter(im=>im.kind==='institution'&&norm(im.city)===norm(city.name));
 const fmtVal=(v,d=2)=>v==null||v===''||v==='***'?'Não disponível':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:d});
 const rows=[['Cidade',r.NAIN,r.NACH],['Prefeitura',r.prefeituraNAIN,r.prefeituraNACH],['Câmara',r.camaraNAIN,r.camaraNACH],['Fórum',r.forumNAIN,r.forumNACH]];
 const available=rows.slice(1).filter(x=>x[1]!=null&&x[1]!==''&&x[1]!=='***'||x[2]!=null&&x[2]!==''&&x[2]!=='***');
 const icons={city:'⌂',pin:'●',population:'♟',income:'▤',literacy:'▱',prefeitura:'▥',camara:'▤',forum:'⚖'};
 const photoCards=photos.map(im=>{const nm=im.name.split('·').slice(1).join('·').trim();return `<figure class="photo"><img src="${im.url}" alt="${im.name}"><figcaption>${nm}</figcaption></figure>`}).join('');
 const markerRows= institutionLayers.map(l=>({id:l.id,name:l.name.replace(/^.*?·\s*/,''),url:l.url}));
 const legend=['≤ 0,40','0,41 – 0,60','0,61 – 0,80','0,81 – 1,00','≥ 1,01'];
 const chartBar=(label,value,max,color,suffix='')=>{const n=(value==null||value===''||value==='***')?null:Number(value);const pct=n==null?0:Math.max(0,Math.min(100,n/max*100));return `<div class="barrow"><div class="barlabel">${label}</div><div class="track"><i style="width:${pct}%;background:${color}"></i></div><b>${n==null?'—':fmtVal(n,2)+suffix}</b></div>`};
 const logoUrl=new URL('logo.png',location.href).href;
 const mapConfig={roads:roads?.url||null,nain:nain?.url||null,municipality:municipality?.url||null,institutions:institutionLayers.map(l=>({name:l.name.replace(/^.*?·\s*/,''),url:l.url}))};
 const mapPage=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ficha Municipal – ${city.name} – PB</title><link rel="stylesheet" href="${new URL('vendor/leaflet.css',location.href).href}"><style>
 *{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#102f43;margin:0;background:#eef1ef}.sheet{width:210mm;min-height:297mm;margin:10px auto;background:#fff;padding:5mm;box-shadow:0 2px 12px #0002}.head{height:16mm;background:#073e4b;color:#fff;padding:3mm 5mm;display:flex;align-items:center;justify-content:space-between;position:relative;overflow:hidden}.brand{display:flex;align-items:center;gap:3mm}.brand img{display:block;width:13mm;height:13mm;object-fit:contain}.brand h1{font-size:17px;margin:0;font-weight:800}.brand h1 span{color:#e8a34a}.brand small{display:block;font-size:9px;margin-top:2px}.headtag{font-size:12px;font-weight:bold;line-height:1.25;border-left:1px solid #fff;padding-left:5mm}.subhead{height:14mm;background:#f8f7f2;display:flex;align-items:center;justify-content:space-between;padding:2mm 5mm;border-bottom:1px solid #e5e4df}.subhead h2{font-size:19px;margin:0;color:#0b3444}.subinfo{display:flex;gap:4mm;align-items:center;font-size:10px}.subinfo strong{font-size:13px}.layout{display:grid;grid-template-columns:1.18fr .92fr;gap:2mm;margin-top:2mm}.panel{border:1px solid #d8dfdd;border-radius:2mm;overflow:hidden;background:#fff;box-shadow:0 1px 2px #0001;margin-bottom:1.5mm}.panel h3{margin:0;background:#07505b;color:#fff;padding:1.5mm 2mm;font-size:9px;display:flex;align-items:center;gap:2mm}.ico{font-size:15px;color:#f0b45f}.pad{padding:1.5mm}.mapbox{height:76mm;width:100%;background:#e7e8df}.maplegend{display:flex;flex-wrap:wrap;gap:.5mm 2mm;padding:1mm;background:#fff;font-size:6.5px}.swatch{display:inline-block;width:8px;height:8px;margin-right:3px;border-radius:1px}.mapnote{font-size:6.5px;color:#53656b;padding:.5mm 1mm}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:2mm}.metric{background:#e8eeee;border-radius:1.5mm;padding:1.8mm;min-height:13mm}.metric b{display:block;font-size:9px}.metric strong{display:block;font-size:18px;margin-top:1mm;color:#074353}.metric small{font-size:8px;color:#52656b}.chartarea{padding:1mm 2mm}.charttitle{font-weight:bold;font-size:10px;margin:1mm 0 2mm}.barrow{display:grid;grid-template-columns:22mm 1fr 14mm;align-items:center;gap:1mm;margin:1mm 0;font-size:7px}.barlabel{font-weight:bold}.track{height:2.8mm;background:#edf0ef;border-radius:2mm;overflow:hidden}.track i{height:100%;display:block;border-radius:2mm}.barrow b{text-align:right;font-size:8px}.table{width:100%;border-collapse:collapse;font-size:8px}.table th,.table td{padding:.9mm .7mm;border:1px solid #dce2e0;text-align:center}.table th{background:#e6eeee}.table td:first-child{text-align:left;font-weight:bold}.photos{display:grid;grid-template-columns:repeat(2,1fr);gap:1mm;margin-top:1mm}.photo{margin:0;border:1px solid #e0e3e1;padding:1mm}.photo img{width:100%;height:24mm;object-fit:cover}.photo figcaption{text-align:center;font-size:8px;font-weight:bold;padding:1mm}.socio .metric strong{font-size:14px}.synthesis{font-size:7.5px;line-height:1.25}.method{font-size:7px;line-height:1.25}.foot{font-size:6.5px;color:#58676d;border-top:1px solid #ddd;margin-top:1mm;padding-top:1mm;display:flex;justify-content:space-between}.actions{text-align:right;margin:0 0 2mm}.actions button{background:#07505b;color:white;border:0;padding:8px 13px;border-radius:5px;font-weight:bold;cursor:pointer}
 @media screen and (max-width:800px){.sheet{width:100%;margin:0;padding:10px}.layout{grid-template-columns:1fr}.mapbox{height:340px}}
 @media print{@page{size:A4 portrait;margin:3mm}html,body{width:204mm;height:291mm;background:#fff;margin:0}.sheet{width:204mm;height:291mm;min-height:0;margin:0;padding:2mm;box-shadow:none;overflow:hidden}.actions{display:none}.head{height:13mm}.subhead{height:12mm}.layout{gap:1.5mm;margin-top:1.5mm;grid-template-columns:1.18fr .92fr}.panel{margin-bottom:1.2mm;break-inside:avoid;page-break-inside:avoid}.panel,.metric,.photo{break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}.head,.panel h3,.metric,.subhead,.table th,.track{-webkit-print-color-adjust:exact;print-color-adjust:exact}.mapbox{height:69mm}.photos{gap:1mm}.photo img{height:21mm}.foot{margin-top:.5mm;padding-top:.5mm}.leaflet-control-attribution{display:none}}
 </style></head><body><main class="sheet"><div class="actions"><button onclick="window.print()">▣ Imprimir / Salvar em PDF</button></div>
 <header class="head"><div class="brand"><img src="${logoUrl}" alt="Logo GeoPortal EPAP"><div><h1>GeoPortal <span>EPAP</span></h1><small>Espaço e Poder: Arquitetura dos Parlamentos</small></div></div><div class="headtag">Ficha Municipal<br>Estudo de Caso</div></header>
 <section class="subhead"><h2>${city.name} – PB</h2><div class="subinfo"><span>⌖ Paraíba · Brasil</span><span>♟ População<br><strong>${fmtVal(r.population,0)} hab.</strong></span></div></section>
 <div class="layout"><section>
 <div class="panel"><h3><span class="ico">▱</span> Rede viária e integração configuracional (NAIN)</h3><div class="mapbox" id="factMap"></div><div class="maplegend" id="factLegend"><b>NAIN:</b>${legend.map((x,i)=>`<span><i class="swatch" style="background:${['#2b83ba','#abdda4','#ffffbf','#fdae61','#d7191c'][i]}"></i>${x}</span>`).join('')}<br><b>Equipamentos:</b>${markerRows.map((x,i)=>`<span><i class="swatch" style="background:${['#07505b','#d69a31','#9c3155'][i%3]}"></i>${x.name}</span>`).join('')}</div><div class="mapnote">Camada temática NAIN sobre a rede RCL; marcadores indicam a localização dos equipamentos institucionais com geometria disponível.</div></div>
 <div class="panel"><h3><span class="ico">▥</span> Equipamentos institucionais e posição na rede</h3><div class="pad"><table class="table"><thead><tr><th>Equipamento</th><th>NAIN</th><th>NACH</th><th>Coordenadas</th></tr></thead><tbody>${rows.slice(1).map((x,i)=>`<tr><td>${x[0]}</td><td>${fmtVal(x[1])}</td><td>${fmtVal(x[2])}</td><td id="coord${i}">—</td></tr>`).join('')}</tbody></table><div class="photos">${photoCards}</div></div></div>
 </section><section>
 <div class="panel"><h3><span class="ico">▮</span> Indicadores configuracionais (ASA)</h3><div class="pad metrics"><div class="metric"><b>NAIN · Integração</b><strong>${fmtVal(r.NAIN)}</strong></div><div class="metric"><b>NACH · Escolha</b><strong>${fmtVal(r.NACH)}</strong></div></div><div class="chartarea"><div class="charttitle">Comparação dos valores por prédio</div><table class="table"><thead><tr><th>Unidade</th><th>NAIN</th><th>NACH</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x[0]}</td><td>${fmtVal(x[1])}</td><td>${fmtVal(x[2])}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="panel"><h3><span class="ico">▥</span> Indicadores sociodemográficos</h3><div class="chartarea"><div class="charttitle">NAIN por unidade e indicadores sociodemográficos</div>${chartBar('Cidade · NAIN',r.NAIN,1.5,'#247ba0')}${chartBar('Prefeitura · NAIN',r.prefeituraNAIN,1.5,'#07505b')}${chartBar('Câmara · NAIN',r.camaraNAIN,1.5,'#d69a31')}${chartBar('Fórum · NAIN',r.forumNAIN,1.5,'#9c3155')}${chartBar('Renda (SM)',r.income,2,'#d69a31',' SM')}${chartBar('Alfabetização',r.literacy,100,'#3a9d8f','%')}${chartBar('População',r.population,Math.max(12000,Number(r.population)||0),'#8064a2',' hab.')}</div><div class="pad metrics socio"><div class="metric"><b>População · estimativa 2026</b><strong>${fmtVal(r.population,0)}</strong><small>habitantes</small></div><div class="metric"><b>Renda média domiciliar per capita</b><strong>${fmtVal(r.income,3)} SM</strong><small>IBGE · Censo 2022</small></div><div class="metric"><b>Taxa de alfabetização</b><strong>${fmtVal(r.literacy,1)}%</strong><small>15 anos ou mais · IBGE 2022</small></div><div class="metric"><b>Emancipação política</b><strong>${fmtVal(r.origin,0)}</strong><small>ano</small></div></div></div>
 <div class="panel"><h3><span class="ico">ⓘ</span> Síntese</h3><div class="pad synthesis">A ficha sintetiza a configuração da rede viária urbana, a integração NAIN, a escolha NACH, a localização dos equipamentos institucionais e os indicadores sociodemográficos do município, conforme as bases e os dados disponíveis no GeoPortal EPAP.</div></div>

 </section></div><div class="panel"><h3><span class="ico">⚙</span> Metodologia e fontes</h3><div class="pad method"><b>Representação da rede:</b> Road Centre Lines (RCL)<br><b>Análise:</b> Análise Segmentar Angular (ASA)<br><b>Indicadores:</b> NAIN (integração) e NACH (escolha)<br><b>Base viária:</b> OpenStreetMap<br><b>Dados sociodemográficos:</b> IBGE · Censo 2022 e estimativa 2026<br><b>Recorte:</b> área urbana da sede municipal</div></div><div class="foot"><span>GeoPortal <b>EPAP</b> · Espaço e Poder: Arquitetura dos Parlamentos</span><span>Ficha municipal · ${city.name} – PB</span></div></main>
 <script src="${new URL('vendor/leaflet.js',location.href).href}"></script><script>
 const m=L.map('factMap',{zoomControl:false,attributionControl:false,scrollWheelZoom:false,maxZoom:19});L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
 const cfg=${JSON.stringify(mapConfig)};const colors=['#07505b','#d69a31','#9c3155'];let bounds=[],focusBounds=null,roadBounds=null;
 const palette=['#2b83ba','#abdda4','#ffffbf','#fdae61','#d7191c'];
 function quantile(values,p){if(!values.length)return 0;const h=(values.length-1)*p,a=Math.floor(h),b=Math.ceil(h);return values[a]+(values[b]-values[a])*(h-a);}
 function colorFor(v,breaks){let ix=breaks.findIndex(x=>v<=x);if(ix<0)ix=4;return palette[ix];}
 async function addGeo(url,kind,index){if(!url)return;try{const gj=await(await fetch(url)).json();const breaks=(gj.features||[]).map(f=>Number(f.properties?.NAIN)).filter(Number.isFinite).sort((a,b)=>a-b);const q=[.2,.4,.6,.8,1].map(p=>quantile(breaks,p));if(kind==='nain'){const ranges=breaks.length?['≤ '+q[0].toFixed(2),...q.slice(1).map((v,i)=>q[i].toFixed(2)+' – '+v.toFixed(2))]:['Sem valores'];const lg=document.getElementById('factLegend');if(lg){const eq=cfg.institutions.map((x,i)=>'<span><i class="swatch" style="background:'+colors[i%3]+'"></i>'+x.name+'</span>').join('');lg.innerHTML='<b>NAIN:</b>'+ranges.map((x,i)=>'<span><i class="swatch" style="background:'+palette[i]+'"></i>'+x+'</span>').join('')+'<br><b>Equipamentos:</b>'+eq;}}const lyr=L.geoJSON(gj,{style:f=>kind==='nain'?{color:colorFor(Number(f.properties?.NAIN),q),weight:3.2,opacity:1,lineCap:'round',lineJoin:'round'}:kind==='roads'?{color:'#fff',weight:.65,opacity:.88}:{color:colors[index%3],weight:1.5,fillColor:colors[index%3],fillOpacity:.95},pointToLayer:(f,ll)=>L.circleMarker(ll,{radius:9,weight:2,color:'#fff',fillColor:colors[index%3],fillOpacity:1}) ,onEachFeature:(f,l)=>{if(kind==='institution')l.bindTooltip(cfg.institutions[index]?.name||'Equipamento institucional')}}).addTo(m);if(lyr.getBounds().isValid()){bounds.push(lyr.getBounds());if(kind==='nain')focusBounds=lyr.getBounds();if(kind==='roads')roadBounds=lyr.getBounds();if(kind==='institution'){const c=lyr.getBounds().getCenter();const el=document.getElementById('coord'+index);if(el)el.textContent=c.lat.toFixed(5)+'°, '+c.lng.toFixed(5)+'°';}}}catch(e){console.warn('Camada não carregada',url,e)}}
 Promise.all([addGeo(cfg.nain,'nain',0),...cfg.institutions.map((x,i)=>addGeo(x.url,'institution',i))]).then(()=>{const focus=focusBounds||roadBounds||(bounds.length?bounds[0]:null);if(focus&&focus.isValid()){m.fitBounds(focus.pad(.015),{maxZoom:18,padding:[2,2]});}else m.setView([-7.2,-36.6],14);setTimeout(()=>m.invalidateSize(),300)});
 </script></body></html>`;
 const w=window.open('','_blank');if(!w){alert('Permita a abertura de pop-ups para gerar a ficha municipal.');return;}w.document.open();w.document.write(mapPage);w.document.close();
}
function setupMap(){
 map=L.map('map',{preferCanvas:true,zoomControl:true}).setView([-7.2,-36.6],7);
 L.control.scale({imperial:false}).addTo(map);
 baseLayers.streets=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
 baseLayers.satellite=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Tiles © Esri'});
 $('overview').onclick=()=>zoomParaíba();
 document.querySelectorAll('[data-base]').forEach(b=>b.onclick=()=>{
  Object.values(baseLayers).forEach(l=>{if(map.hasLayer(l))map.removeLayer(l)});
  $('map').classList.toggle('black-background',b.dataset.base==='black');
  if(b.dataset.base==='streets'||b.dataset.base==='satellite')baseLayers[b.dataset.base].addTo(map);
  document.querySelectorAll('.basemap').forEach(x=>x.classList.toggle('active',x===b));
 });
 renderStateLayer();renderCityGroups();
 const stateLayer=layers.find(l=>l.type==='state');
 if(stateLayer)toggleLayer(stateLayer.id,true);
}
function layerControl(l){
 const label=`${l.name}<small>${Number(l.count||0).toLocaleString('pt-BR')} feições</small>`;
 const institutionImage=l.type==='institution'?(data.images||[]).find(im=>im.kind==='institution'&&norm(im.city)===norm(l.cityName)&&((/prefeitura/i.test(l.name)&&/prefeitura/i.test(im.name))||(/câmara/i.test(l.name)&&/camara/i.test(norm(im.name)))||(/fórum/i.test(l.name)&&/forum/i.test(norm(im.name)))||(/prefeitura e câmara/i.test(l.name)&&/prefeitura/i.test(im.name)))):null;
 const imageHtml=institutionImage?`<figure class="institution-preview"><a href="${institutionImage.url}" class="preview-image" data-full-image="${institutionImage.url}" data-image-name="${institutionImage.name}"><img loading="lazy" src="${institutionImage.url}" alt="${institutionImage.name}"></a><figcaption>${institutionImage.name} <a class="download-image" href="${institutionImage.url}" download title="Baixar imagem">↓ Baixar</a></figcaption></figure>`:'';
 return `<div class="layer-row" data-layer-row="${l.id}"><input type="checkbox" id="chk-${l.id}" data-layer="${l.id}"><label for="chk-${l.id}">${label}</label><button type="button" class="attribute-layer" data-attributes="${l.id}" title="Criar mapa por variável da tabela de atributos" aria-label="Criar mapa por variável">▤</button><button type="button" class="zoom-layer" data-zoom-layer="${l.id}" title="Ativar e aproximar esta camada" aria-label="Ativar e aproximar esta camada">⌕</button><a class="download-layer" href="${l.url}" download title="Baixar camada GeoJSON" aria-label="Baixar camada GeoJSON">↓</a></div>${imageHtml}`;
}
function renderStateLayer(){
 const l=layers.find(x=>x.type==='state');
 $('stateLayers').innerHTML=l?layerControl(l):'<small>Camada estadual indisponível.</small>';
 bindLayerCheckboxes();
}
function renderCityGroups(){
 $('cityLayerGroups').innerHTML=cities.map((c,i)=>{
  const cityLayers=layers.filter(l=>l.city===c.id);
  const territorial=cityLayers.filter(l=>l.type==='municipality');
  const config=cityLayers.filter(l=>['nain','nach','roads','institution'].includes(l.type));
  const socio=cityLayers.filter(l=>['income','literacy'].includes(l.type));
  return `<details class="city-accordion" ${i===0?'':''}><summary><span>${c.name}</span><button class="zoom-city" data-zoom="${c.id}" title="Aproximar ${c.name}" aria-label="Aproximar ${c.name}">⌕</button></summary>
  <div class="city-accordion-body">
   <details class="layer-subgroup" open><summary>Limite municipal</summary>${territorial.map(layerControl).join('')}</details>
   <details class="layer-subgroup" open><summary>Dados configuracionais</summary>${config.map(layerControl).join('')}</details>
   <details class="layer-subgroup" open><summary>Dados sociodemográficos</summary>${socio.map(layerControl).join('')}</details>
  </div></details>`;
 }).join('');
 bindLayerCheckboxes();
 document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();zoomCity(b.dataset.zoom);});
}
function bindLayerCheckboxes(){
 document.querySelectorAll('[data-layer]').forEach(ch=>ch.onchange=()=>toggleLayer(ch.dataset.layer,ch.checked));
 document.querySelectorAll('[data-zoom-layer]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();zoomToLayer(b.dataset.zoomLayer);});
 document.querySelectorAll('[data-attributes]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();openAttributeSelector(b.dataset.attributes);});
}
async function fitLayerBounds(l){
 await new Promise(resolve=>setTimeout(resolve,250));
 map.invalidateSize(true);
 const b=l.layer.getBounds();
 if(!b.isValid())throw new Error('A camada não possui uma extensão geográfica válida.');
 const span=Math.max(b.getNorth()-b.getSouth(),b.getEast()-b.getWest());
 const targetZoom=span<0.015?15:span<0.04?14:span<0.10?13:12;
 map.stop();
 map.setView(b.getCenter(),targetZoom,{animate:false});
 map.invalidateSize(true);
}
async function zoomToLayer(id){
 const l=layers.find(x=>x.id===id);if(!l)return;
 try{await loadLayer(l);if(!map.hasLayer(l.layer)){l.layer.addTo(map);activeLayers.set(id,l);const cb=$(`chk-${id}`);if(cb)cb.checked=true;updateLegend();}l.layer.bringToFront();await fitLayerBounds(l);$('mapStatus').textContent=`${activeLayers.size} camada(s) ativa(s) · ${l.cityName||l.name}`;}catch(e){$('mapStatus').textContent=e.message;}
}
async function openAttributeSelector(id){
 const l=layers.find(x=>x.id===id);if(!l)return;
 try{
  await loadLayer(l);const fields=[...new Set(l.data.features.flatMap(f=>Object.entries(f.properties||{}).filter(([k,v])=>v!==null&&v!==''&&Number.isFinite(Number(v))).map(([k])=>k)))];
  const old=document.querySelector(`[data-attribute-panel="${id}"]`);if(old){old.remove();return;}document.querySelectorAll('.attribute-panel').forEach(x=>x.remove());
  const row=document.querySelector(`[data-layer-row="${id}"]`),panel=document.createElement('div');panel.className='attribute-panel';panel.dataset.attributePanel=id;
  panel.innerHTML=fields.length?`<label>Variável da tabela de atributos</label><select aria-label="Variável para mapa">${fields.map(f=>`<option value="${f}">${f}</option>`).join('')}</select><button type="button">Gerar mapa</button>`:'<small>Não há campos numéricos disponíveis nesta camada.</small>';
  row.after(panel);const apply=panel.querySelector('button');if(apply)apply.onclick=()=>applyAttributeMap(id,panel.querySelector('select').value);
 }catch(e){$('mapStatus').textContent=e.message;}
}
function applyAttributeMap(id,field){
 const l=layers.find(x=>x.id===id);if(!l||!field)return;const vals=l.data.features.map(f=>Number(f.properties?.[field])).filter(Number.isFinite).sort((a,b)=>a-b);
 if(!vals.length){$('mapStatus').textContent='A variável selecionada não possui valores numéricos.';return;}
 l.thematicField=field;l.values=[.2,.4,.6,.8,1].map(p=>quantile(vals,p));l.min=vals[0];l.max=vals.at(-1);l.layer.setStyle(f=>getStyle(l,f));
 if(!map.hasLayer(l.layer)){l.layer.addTo(map);activeLayers.set(id,l);const cb=$(`chk-${id}`);if(cb)cb.checked=true;}l.layer.bringToFront();updateLegend();fitLayerBounds(l);$('mapStatus').textContent=`Mapa temático · ${l.cityName} · ${field}`;
}
function zoomParaíba(){
 const l=layers.find(x=>x.type==='state');if(!l)return;
 loadLayer(l).then(x=>{const b=x.layer.getBounds();if(b.isValid())map.fitBounds(b,{padding:[24,24]});});
}
async function zoomCity(id){
 const l=layers.find(x=>x.city===id&&x.type==='municipality');if(!l)return;
 await loadLayer(l);const b=l.layer.getBounds();if(b.isValid())map.fitBounds(b,{padding:[28,28],maxZoom:13});
 const d=[...document.querySelectorAll('.city-accordion')].find(el=>el.querySelector(`[data-zoom="${id}"]`));if(d)d.open=true;
}
function quantile(vals,p){if(!vals.length)return 0;const h=(vals.length-1)*p,a=Math.floor(h),b=Math.ceil(h);return vals[a]+(vals[b]-vals[a])*(h-a);}
function getStyle(l,feature){
 const p=feature.properties||{};
 if(l.thematicField){const raw=Number(p[l.thematicField]);if(!Number.isFinite(raw))return {color:'transparent',weight:0,fillOpacity:0};let idx=l.values.findIndex(x=>raw<=x);if(idx<0)idx=4;const geom=feature.geometry?.type||'';if(geom.includes('Line'))return {color:spectral[idx],weight:3.1,opacity:1,lineCap:'round',lineJoin:'round'};if(geom.includes('Point'))return {color:spectral[idx],fillColor:spectral[idx],radius:6,weight:1,fillOpacity:1};return {color:'transparent',weight:0,fillColor:spectral[idx],fillOpacity:1};}
 if(l.type==='nain'||l.type==='nach'){
  const val=Number(p[l.metric]);const vals=l.values||[];let idx=vals.findIndex(x=>val<=x);if(idx<0)idx=4;
  return {color:spectral[idx],weight:2.8,opacity:1,lineCap:'round',lineJoin:'round'};
 }
 if(l.type==='roads')return {color:'#fff',weight:.65,opacity:.88,lineCap:'round'};
 if(l.type==='state')return {color:'#102f43',weight:.65,opacity:.8,fillColor:'#dce5e9',fillOpacity:.025};
 if(l.type==='municipality')return {color:'#102f43',weight:1.6,opacity:1,fillColor:'#102f43',fillOpacity:.025};
 if(l.type==='income'||l.type==='literacy'){
  const raw=p[l.metric]??(l.type==='income'?(p.RENDA_SM??p.V06004):p.PERC_ALFABETIZACAO),val=raw==null||raw===''?NaN:Number(raw);
  if(!Number.isFinite(val))return {color:'transparent',weight:0,fillOpacity:0};
  let idx=l.values.findIndex(x=>val<=x);if(idx<0)idx=4;
  return {color:(l.type==='income'?pink:blue)[idx],weight:.45,opacity:.95,fillColor:(l.type==='income'?pink:blue)[idx],fillOpacity:.88};
 }
 return {color:'#e17f50',weight:2,fillColor:'#e17f50',fillOpacity:.45};
}
async function loadLayer(l){
 if(l.layer)return l;
 const r=await fetch(l.url);if(!r.ok)throw Error('Falha ao carregar '+l.name);
 l.data=await r.json();
 if(l.metric){
  const vals=l.data.features.map(f=>{const v=f.properties?.[l.metric]??(l.type==='income'?(f.properties?.RENDA_SM??f.properties?.V06004):f.properties?.PERC_ALFABETIZACAO);return v===null||v===''?NaN:Number(v);}).filter(Number.isFinite).sort((a,b)=>a-b);
  l.values=[.2,.4,.6,.8,1].map(p=>quantile(vals,p));
  l.min=vals[0];l.max=vals.at(-1);
 }
 l.layer=L.geoJSON(l.data,{style:f=>getStyle(l,f),pointToLayer:(f,latlng)=>L.circleMarker(latlng,{radius:6,color:'#e17f50',fillOpacity:.6}),onEachFeature:(f,layer)=>{
  const props=Object.entries(f.properties||{}).map(([k,v])=>`<tr><th>${k}</th><td>${v??'—'}</td></tr>`).join('');
  layer.bindPopup(`<b>${l.cityName||'Paraíba'} · ${l.name}</b><div class="popup-table"><table>${props}</table></div>`);
 }});
 return l;
}
async function toggleLayer(id,on){
 const l=layers.find(x=>x.id===id);if(!l)return;
 try{
  await loadLayer(l);
  if(on){l.layer.addTo(map);activeLayers.set(id,l);if(['nain','nach','roads','income','literacy'].includes(l.type)){l.layer.bringToFront();await fitLayerBounds(l);}}
  else{map.removeLayer(l.layer);activeLayers.delete(id);}
  updateLegend();$('mapStatus').textContent=`${activeLayers.size} camada(s) ativa(s)${l.cityName?' · '+l.cityName:''}`;
 }catch(e){$('mapStatus').textContent=e.message;const cb=$(`chk-${id}`);if(cb)cb.checked=false;}
}
function updateLegend(){
 const thematic=[...activeLayers.values()].filter(x=>x.metric||x.thematicField);
 if(!thematic.length){$('legendContent').textContent='Ative NAIN, NACH, renda ou alfabetização para visualizar a legenda.';return;}
 $('legendContent').innerHTML=thematic.map(l=>{
  const colors=l.thematicField?spectral:l.type==='income'?pink:l.type==='literacy'?blue:spectral;
  let rows='';
  for(let i=0;i<5;i++){
   const lo=i===0?l.min:l.values[i-1],hi=l.values[i];
   rows+=`<div class="legend-class"><i style="background:${colors[i]}"></i><span>${fmt(lo,3)} – ${fmt(hi,3)}</span></div>`;
  }
  return `<div class="legend-item"><strong>${l.cityName} · ${l.thematicField||l.name}</strong>${rows}<small>Quantil · 5 classes${l.thematicField?' · Spectral invertido':''}</small></div>`;
 }).join('');
}

function setupCharts(){
 const metrics=[['NAIN','NAIN · Integração'],['NACH','NACH · Escolha'],['income','Renda média'],['literacy','Alfabetização'],['population','População']];
 $('chartControls').innerHTML='<div class="control-block"><b>Visualização</b><div><label for="chartMode">Tipo de gráfico</label><select id="chartMode"><option value="municipios">Comparação entre municípios (modelo atual)</option><option value="predios">Comparação por prédio (Cidade, Prefeitura, Câmara e Fórum)</option></select></div></div><div class="control-block" id="metricControl"><b>Indicadores</b><div>'+metrics.map(([k,n])=>`<label><input type="checkbox" data-metric="${k}" checked> ${n}</label>`).join('')+'</div></div><div class="control-block"><b>Municípios</b><div>'+cities.map(c=>`<label><input type="checkbox" data-city="${c.id}" checked> ${c.name}</label>`).join('')+'</div></div>';
 document.querySelectorAll('#chartControls input').forEach(x=>x.onchange=renderCharts);
 $('chartMode').onchange=()=>{ $('metricControl').style.display=$('chartMode').value==='predios'?'none':''; renderCharts(); };
 $('toggleChart').onclick=()=>{const hide=!$('charts').hidden;$('charts').hidden=hide;$('chartControls').hidden=hide;$('toggleChart').textContent=hide?'Mostrar painel':'Ocultar painel';};
 renderCharts();
}
function renderCharts(){
 const chosen=[...document.querySelectorAll('[data-city]:checked')].map(x=>cities.find(c=>c.id===x.dataset.city)).filter(Boolean);
 if($('chartMode')?.value==='predios'){renderBuildingCharts(chosen);return;}
 const metrics=[['NAIN','NAIN · Integração','NAIN'],['NACH','NACH · Escolha','NACH'],['income','Renda média','income'],['literacy','Alfabetização','literacy'],['population','População','population']].filter(m=>document.querySelector(`[data-metric="${m[0]}"]`)?.checked);
 $('charts').innerHTML=metrics.map(([key,title,field])=>{
  const vals=chosen.map(c=>{const r=indicatorRows.find(x=>norm(x.city)===norm(c.name));return {name:c.name,value:Number(r?.[field])};}).filter(x=>Number.isFinite(x.value));
  const color=chartColors[key],w=760,h=300,left=62,right=24,top=24,bottom=78;
  if(!vals.length)return `<article class="chart-card"><h3><i class="metric-dot" style="background:${color}"></i>${title}</h3><div class="empty">Não há valores disponíveis para os municípios selecionados.</div></article>`;
  const min=Math.min(0,...vals.map(x=>x.value)),max=Math.max(...vals.map(x=>x.value)),range=max-min||1;
  const x=i=>left+(vals.length===1?0:i*(w-left-right)/(vals.length-1)),y=v=>top+(max-v)/range*(h-top-bottom);
  const points=vals.map((v,i)=>`${x(i)},${y(v.value)}`).join(' ');
  const ticks=[0,.25,.5,.75,1].map(p=>{const v=min+(max-min)*p,yy=y(v);return `<line x1="${left}" y1="${yy}" x2="${w-right}" y2="${yy}" stroke="#e5ebee"/><text x="${left-9}" y="${yy+4}" text-anchor="end" font-size="10" fill="#637987">${fmt(v,field==='population'?0:2)}</text>`;}).join('');
  const marks=vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v.value)}" r="5" fill="${color}" stroke="#fff" stroke-width="2"><title>${v.name}: ${fmt(v.value,field==='population'?0:3)}</title></circle><text transform="translate(${x(i)},${h-bottom+13}) rotate(-38)" text-anchor="end" font-size="10" fill="#425b69">${v.name}</text>`).join('');
  return `<article class="chart-card line-chart-card"><h3><i class="metric-dot" style="background:${color}"></i>${title}</h3><div class="line-chart-wrap"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico em linhas de ${title} por município">${ticks}<line x1="${left}" y1="${top}" x2="${left}" y2="${h-bottom}" stroke="#9aaab3"/><line x1="${left}" y1="${h-bottom}" x2="${w-right}" y2="${h-bottom}" stroke="#9aaab3"/><polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${marks}</svg></div></article>`;
 }).join('');
}
function renderBuildingCharts(chosen){
 const series=[['Cidade','NAIN','NACH','#247bb5','circle'],['Prefeitura','prefeituraNAIN','prefeituraNACH','#ff7900','square'],['Câmara','camaraNAIN','camaraNACH','#2ca02c','triangle'],['Fórum','forumNAIN','forumNACH','#d62728','diamond']];
 const metrics=[['NAIN','NAIN · Integração angular'],['NACH','NACH · Escolha angular']];
 $('charts').innerHTML=metrics.map(([metric,title])=>{
  const field=metric==='NAIN'?1:2,w=940,h=420,left=64,right=28,top=46,bottom=94;
  const rows=chosen.map(c=>indicatorRows.find(r=>norm(r.city)===norm(c.name))).filter(Boolean);
  const vals=rows.flatMap(r=>series.map(s=>Number(r[s[field]])).filter(Number.isFinite));
  if(!vals.length)return `<article class="chart-card"><h3>${title}</h3><div class="empty">Não há valores disponíveis para os municípios selecionados.</div></article>`;
  const min=Math.min(0,...vals),max=Math.max(...vals),range=max-min||1;
  const x=i=>left+(rows.length===1?0:i*(w-left-right)/(rows.length-1)),y=v=>top+(max-v)/range*(h-top-bottom);
  const ticks=[0,.25,.5,.75,1].map(p=>{const v=min+(max-min)*p,yy=y(v);return `<line x1="${left}" y1="${yy}" x2="${w-right}" y2="${yy}" stroke="#e1e6e9" stroke-dasharray="3 3"/><text x="${left-10}" y="${yy+4}" text-anchor="end" font-size="12" fill="#52636d">${fmt(v,2)}</text>`;}).join('');
  const legend=series.map(s=>`<span class="building-legend-item"><i style="background:${s[3]}"></i>${s[0]}</span>`).join('');
  const lines=series.map((s,si)=>{
   const pts=rows.map((r,i)=>({x:x(i),v:Number(r[s[field]])})).filter(p=>Number.isFinite(p.v));
   const path=pts.map(p=>`${p.x},${y(p.v)}`).join(' ');
   const marks=pts.map(p=>{
    let shape=s[4]==='square'?`<rect x="${p.x-5}" y="${y(p.v)-5}" width="10" height="10" fill="${s[3]}"/>`:s[4]==='triangle'?`<path d="M ${p.x} ${y(p.v)-6} L ${p.x+6} ${y(p.v)+5} L ${p.x-6} ${y(p.v)+5} Z" fill="${s[3]}"/>`:s[4]==='diamond'?`<path d="M ${p.x} ${y(p.v)-6} L ${p.x+6} ${y(p.v)} L ${p.x} ${y(p.v)+6} L ${p.x-6} ${y(p.v)} Z" fill="${s[3]}"/>`:`<circle cx="${p.x}" cy="${y(p.v)}" r="5" fill="${s[3]}"/>`;
    return `${shape}<text x="${p.x}" y="${y(p.v)-10-(si%2)*11}" text-anchor="middle" font-size="11" font-weight="700" fill="#202b31">${fmt(p.v,2)}</text>`;
   }).join('');
   return `${pts.length>1?`<polyline points="${path}" fill="none" stroke="${s[3]}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`:''}${marks}`;
  }).join('');
  const labels=rows.map((r,i)=>`<text transform="translate(${x(i)},${h-bottom+24}) rotate(-35)" text-anchor="end" font-size="12" fill="#344b57">${r.city}</text>`).join('');
  return `<article class="chart-card line-chart-card building-chart-card"><h3>${title} — comparação por prédio</h3><div class="building-legend">${legend}</div><div class="line-chart-wrap"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}, comparação entre cidade, prefeitura, câmara e fórum por município">${ticks}<line x1="${left}" y1="${top}" x2="${left}" y2="${h-bottom}" stroke="#9aaab3"/><line x1="${left}" y1="${h-bottom}" x2="${w-right}" y2="${h-bottom}" stroke="#9aaab3"/>${lines}${labels}</svg></div><p class="source-note">Valores conforme a planilha geral. Registros sem medida (*** ) não são plotados.</p></article>`;
 }).join('');
}
function setupASA(){
 $('asaCity').innerHTML=cities.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
 $('asaCity').onchange=()=>loadASATable();$('asaMetric').onchange=()=>loadASATable();
 $('asaPrev').onclick=()=>{if(asaPage>0){asaPage--;renderASAPage();}};
 $('asaNext').onclick=()=>{const max=Math.ceil(asaRows.length/30)-1;if(asaPage<max){asaPage++;renderASAPage();}};
 loadASATable();
}
async function loadASATable(){
 const city=$('asaCity').value||cities[0].id,type=$('asaMetric').value||'nain';
 const l=layers.find(x=>x.city===city&&x.type===type);if(!l)return;
 $('asaInfo').textContent='Carregando tabela de atributos…';
 try{
  await loadLayer(l);asaRows=l.data.features.map((f,i)=>({__segmento:i+1,...(f.properties||{})}));asaPage=0;
  $('asaInfo').textContent=`${l.cityName} · ${l.name} · ${asaRows.length.toLocaleString('pt-BR')} segmentos. Exibição paginada de 30 registros.`;
  renderASAPage();
 }catch(e){$('asaInfo').textContent=e.message;}
}
function renderASAPage(){
 const start=asaPage*30,rows=asaRows.slice(start,start+30),keys=asaRows.length?Object.keys(asaRows[0]):[];
 $('asaTable').innerHTML=`<thead><tr>${keys.map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${keys.map(k=>`<td>${typeof r[k]==='number'?fmt(r[k],5):r[k]??'—'}</td>`).join('')}</tr>`).join('')}</tbody>`;
 $('asaPage').textContent=`Página ${asaPage+1} de ${Math.max(1,Math.ceil(asaRows.length/30))}`;
 $('asaPrev').disabled=asaPage===0;$('asaNext').disabled=(asaPage+1)*30>=asaRows.length;
}
init().catch(e=>{const msg=document.createElement('p');msg.style.cssText='padding:20px;background:#fee;color:#7b1d1d';msg.textContent='Falha ao iniciar o Geoportal: '+(e?.message||String(e));document.body.insertBefore(msg,document.body.firstChild);console.error('Falha de inicialização do GeoPortal EPAP',e);});