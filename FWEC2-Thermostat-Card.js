const V="0.10.1";
class FWECard extends HTMLElement{
constructor(){super();this.attachShadow({mode:"open"});this.history={temperature:[],humidity:[]};this.historyEntities="";this.historyFetched=0;this.historyLoading=false;this.pointerActive=false}
static getStubConfig(){return{title:"FWEC2 Thermostat",temperature_step:.5,entities:{}}}
static getConfigForm(){
 const labels={title:"Card title",temperature_step:"Temperature adjustment step",ha_control:"Home Assistant control",mode:"Thermostat state",fan_command:"Fan control",heating_setpoint:"Heating target",cooling_setpoint:"Cooling target",room_temperature:"Room temperature",humidity:"Humidity",active_setpoint:"Active setpoint",user_setpoint:"User setpoint",actual_fan:"Actual fan speed",economy:"Economy active",dehumidification:"Dehumidification active",cooling_output:"Cooling output",heating_output:"Heating output",alarm:"Alarm"};
 const entity=(name,domain,required=false)=>({name,required,selector:{entity:{domain}}});
 return{
  schema:[
   {name:"title",selector:{text:{}}},
   {name:"temperature_step",selector:{number:{min:.1,max:5,step:.1,mode:"box",unit_of_measurement:"°C"}}},
   {type:"expandable",name:"entities",title:"FWEC2 entities",flatten:false,schema:[
    entity("ha_control","switch",true),entity("mode","select",true),entity("fan_command","select",true),
    entity("heating_setpoint","number",true),entity("cooling_setpoint","number",true),
    entity("room_temperature","sensor"),entity("humidity","sensor"),
    entity("active_setpoint","sensor"),entity("user_setpoint","sensor"),entity("actual_fan","sensor"),
    entity("economy","binary_sensor"),entity("dehumidification","binary_sensor"),
    entity("cooling_output","binary_sensor"),entity("heating_output","binary_sensor"),entity("alarm","binary_sensor")
   ]}
  ],
  computeLabel:s=>labels[s.name],
  computeHelper:s=>s.name==="entities"?"Choose the entities created by your FWEC2 ESPHome device.":undefined
 };
}
setConfig(c){if(!c?.entities)throw Error("entities: is required");this.c={title:"FWEC2 Thermostat",temperature_step:.5,mode_options:{off:"Off",heating:"Heating",cooling:"Cooling"},fan_options:{automatic:"Automatic",low:"Low",medium:"Medium",high:"High"},...c,mode_options:{off:"Off",heating:"Heating",cooling:"Cooling",...c.mode_options},fan_options:{automatic:"Automatic",low:"Low",medium:"Medium",high:"High",...c.fan_options}}}
set hass(h){this.h=h;if(this.pendingFan&&this.n(this.e("fan_command")?.state)===this.n(this.pendingFan)){this.pendingFan="";clearTimeout(this.pendingFanTimer)}if(this.pendingMode&&this.n(this.e("mode")?.state)===this.n(this.pendingMode)){this.pendingMode="";clearTimeout(this.pendingModeTimer)}this.render();this.fetchHistory()}getCardSize(){return 14}getGridOptions(){return{columns:12,min_columns:6}}
id(k){return this.c.entities[k]}e(k){return this.h.states[this.id(k)]}n(v){return String(v??"").toLowerCase()}ctl(){return this.e("ha_control")?.state==="on"}mode(){let s=this.n(this.e("mode")?.state),o=this.c.mode_options;return s===this.n(o.heating)?"heating":s===this.n(o.cooling)?"cooling":"off"}targetMode(){let selected=this.adjustTarget||this.mode();return selected==="heating"?"heating":"cooling"}key(){return this.targetMode()==="heating"?"heating_setpoint":"cooling_setpoint"}fetchHistory(){let tempId=this.id("room_temperature"),humidityId=this.id("humidity"),ids=[tempId,humidityId].filter(Boolean);if(!this.h?.callWS||!ids.length)return;let signature=ids.join("|"),now=Date.now();if(this.historyEntities===signature&&(this.historyLoading||now-this.historyFetched<300000))return;this.historyEntities=signature;this.historyFetched=now;this.historyLoading=true;let end=new Date(),start=new Date(now-86400000),series=(result,id)=>{if(!id)return[];let values=(result?.[id]||[]).map(x=>Number(x.s??x.state)).filter(Number.isFinite),step=Math.max(1,Math.ceil(values.length/80));return values.filter((_,i)=>i%step===0)};this.h.callWS({type:"history/history_during_period",entity_ids:ids,start_time:start.toISOString(),end_time:end.toISOString(),minimal_response:true,no_attributes:true}).then(result=>{this.history={temperature:series(result,tempId),humidity:series(result,humidityId)};this.historyLoading=false;this.render()}).catch(()=>{this.historyLoading=false})}sparkline(){let makePoints=values=>{if(values.length<2)return"";let min=Math.min(...values),max=Math.max(...values),range=max-min||1;return values.map((v,i)=>`${(i/(values.length-1)*300).toFixed(1)},${(55-(v-min)/range*47).toFixed(1)}`).join(" ")},temp=makePoints(this.history.temperature||[]),humidity=makePoints(this.history.humidity||[]);if(!temp&&!humidity)return"";return`<div class="sparkline"><div class="graph-legend">${temp?'<span class="temperature-line">Temperature</span>':""}${humidity?'<span class="humidity-line">Humidity</span>':""}<small>24 hours</small></div><svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="Room temperature and humidity history">${temp?`<polyline class="temperature-history" points="${temp}"></polyline>`:""}${humidity?`<polyline class="humidity-history" points="${humidity}"></polyline>`:""}</svg></div>`}plainStat(label,value,key){if(!this.id(key))return"";return`<div class="plain-stat"><small>${label}</small><b>${this.esc(value)}</b></div>`}targetMetric(kind,label,key,icon){if(!this.id(key))return"";return`<button class="metric target-choice ${this.ctl()?"enabled":""}" data-a="target" data-v="${kind}" ${!this.ctl()?"disabled":""}><ha-icon icon="${icon}"></ha-icon><span><small>${label}</small><b>${this.esc(this.fmt(key,"°C"))}</b></span></button>`}tempInfo(){let key=this.key(),entity=this.e(key),value=parseFloat(entity?.state),step=Number(this.c.temperature_step)||Number(entity?.attributes.step)||.5,min=Number(entity?.attributes.min),max=Number(entity?.attributes.max);return{key,entity,value,step,min,max}}normalizeTemp(value,direction=0){let x=this.tempInfo(),base=Number.isFinite(x.min)?x.min:0,q=(value-base)/x.step,v=direction>0?base+(Math.floor(q+1e-9)+1)*x.step:direction<0?base+(Math.ceil(q-1e-9)-1)*x.step:base+Math.round(q)*x.step;if(Number.isFinite(x.min))v=Math.max(x.min,v);if(Number.isFinite(x.max))v=Math.min(x.max,v);return Math.round(v*1000)/1000}shiftTemp(direction){let x=this.tempInfo();if(!x.key||!Number.isFinite(x.value))return;this.call("number","set_value",{entity_id:this.id(x.key),value:this.normalizeTemp(x.value,direction)})}openTempDialog(){let x=this.tempInfo(),dialog=this.shadowRoot.querySelector(".temp-dialog"),input=dialog?.querySelector("input");if(!dialog||!input||!Number.isFinite(x.value))return;input.value=x.value;input.step=x.step;if(Number.isFinite(x.min))input.min=x.min;else input.removeAttribute("min");if(Number.isFinite(x.max))input.max=x.max;else input.removeAttribute("max");dialog.querySelector(".dialog-title").textContent=this.targetMode()==="heating"?"Set heating target":"Set cooling target";dialog.onclose=()=>this.render();dialog.showModal();setTimeout(()=>{input.focus();input.select()},0);input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();this.saveTempDialog()}if(e.key==="Escape")dialog.close()}}shiftDialog(direction){let input=this.shadowRoot.querySelector(".temp-dialog input"),value=Number(input?.value);if(!input||!Number.isFinite(value))return;input.value=this.normalizeTemp(value,direction);input.focus({preventScroll:true})}saveTempDialog(){let dialog=this.shadowRoot.querySelector(".temp-dialog"),input=dialog?.querySelector("input"),x=this.tempInfo(),value=Number(input?.value);if(!dialog||!Number.isFinite(value)||!this.id(x.key))return;value=this.normalizeTemp(value);dialog.close();this.call("number","set_value",{entity_id:this.id(x.key),value})}
fmt(k,u=""){let e=this.e(k);if(!e||["unknown","unavailable"].includes(e.state))return"—";let x=parseFloat(e.state),v=Number.isFinite(x)?x.toFixed(1).replace(".0",""):e.state,z=e.attributes.unit_of_measurement||u;return z?v+" "+z:v}
esc(v){return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")}
async call(d,s,x){try{this.err="";await this.h.callService(d,s,x);return true}catch(e){this.err=e?.message||String(e)||"Home Assistant service call failed";console.error("FWEC2 Thermostat Card:",e);this.render();return false}}async toggleControl(){let id=this.id("ha_control"),entity=id&&this.h.states[id];if(!id||!entity){this.err="The Home Assistant control entity is missing or unavailable.";this.render();return}await this.call("switch",entity.state==="on"?"turn_off":"turn_on",{entity_id:id})}
click(e){let b=e.composedPath().find(x=>x?.dataset?.a);if(!b||b.disabled)return;if(b.dataset.a==="ctl")return;if(b.dataset.a==="target"){if(!this.ctl())return;this.adjustTarget=b.dataset.v;this.render();this.openTempDialog();return}if(!this.ctl())return;if(["mode","fan"].includes(b.dataset.a)){let isFan=b.dataset.a==="fan",k=isFan?"fan_command":"mode",option=this.c[b.dataset.a+"_options"][b.dataset.v],pendingKey=isFan?"pendingFan":"pendingMode",timerKey=isFan?"pendingFanTimer":"pendingModeTimer";this[pendingKey]=option;clearTimeout(this[timerKey]);this[timerKey]=setTimeout(()=>{this[pendingKey]="";this.render()},12000);this.render();return this.call("select","select_option",{entity_id:this.id(k),option}).then(ok=>{if(!ok){this[pendingKey]="";clearTimeout(this[timerKey]);this.render()}})}if(b.dataset.a==="dialog-step")return this.shiftDialog(Number(b.dataset.v));if(b.dataset.a==="save-temp")return this.saveTempDialog();if(b.dataset.a==="cancel-temp")return this.shadowRoot.querySelector(".temp-dialog")?.close()}
seg(type,opts,state,disabled){let icons=type==="mode"?{off:"mdi:power",heating:"mdi:fire",cooling:"mdi:snowflake"}:{automatic:"mdi:fan-auto",low:"mdi:fan-speed-1",medium:"mdi:fan-speed-2",high:"mdi:fan-speed-3"};return Object.entries(opts).map(([k,v])=>`<button class="${this.n(state)===this.n(v)?"on":""}" data-a="${type}" data-v="${k}" ${disabled?"disabled":""}><ha-icon icon="${icons[k]}"></ha-icon><small>${v}</small></button>`).join("")}
metric(i,l,v,k){if(!this.id(k))return"";return`<div class="metric"><ha-icon icon="${i}"></ha-icon><span><small>${l}</small><b>${this.esc(v)}</b></span></div>`}
status(k,i,l,alarm=false){if(!this.id(k))return"";let e=this.e(k),on=e?.state==="on";return`<div class="status"><span><ha-icon icon="${i}"></ha-icon>${l}</span><b class="${on?(alarm?"bad":"good"):""}">${!e?"—":on?(alarm?"Alarm":"Active"):(alarm?"Clear":"Inactive")}</b></div>`}
render(){if(!this.c||!this.h)return;if(this.shadowRoot.querySelector(".temp-dialog")?.open||this.pointerActive)return;let ctl=this.ctl(),m=this.mode(),state=this.e("mode")?.state||"Unknown",room=parseFloat(this.e("room_temperature")?.state),unit=this.e("room_temperature")?.attributes.unit_of_measurement||"°C",missing=Object.entries(this.c.entities).filter(([,id])=>id&&!this.h.states[id]);
this.shadowRoot.innerHTML=`<style>
:host{display:block;color:#ecebe7;font-family:-apple-system,BlinkMacSystemFont,"Manrope",system-ui,sans-serif;-webkit-font-smoothing:antialiased}*{box-sizing:border-box}.card{--accent:#9a9690;--glow:rgba(154,150,144,.16);position:relative;isolation:isolate;overflow:hidden;padding:20px 20px 16px;border:1px solid rgba(255,255,255,.10);border-radius:20px;background:linear-gradient(180deg,#1b1d22 0%,#181a1e 100%);box-shadow:0 18px 45px rgba(0,0,0,.28)}.card.heating{--accent:#f0a05f;--glow:rgba(230,112,49,.28)}.card.cooling{--accent:#75c8ef;--glow:rgba(47,148,218,.28)}.card:before{content:"";position:absolute;z-index:-1;inset:auto -12% -22% -12%;height:58%;pointer-events:none;background:radial-gradient(ellipse at 50% 100%,var(--glow),transparent 68%);filter:blur(10px)}header,.identity,.metric,.status,.status span{display:flex;align-items:center}header{justify-content:space-between;gap:12px;margin-bottom:12px}.identity{flex:1;min-width:0}.hero{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px;border-radius:13px;color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,#232529);box-shadow:inset 0 1px rgba(255,255,255,.05)}h2{margin:0;overflow:hidden;color:#ecebe7;font-size:17px;font-weight:700;white-space:nowrap;text-overflow:ellipsis}.sub{margin-top:3px;color:#8a8884;font-size:11px}.control,button{appearance:none;color:#c2c0bb;border:1px solid rgba(255,255,255,.08);background:#232529;border-radius:11px}.control{flex:0 0 33.333%;width:33.333%;min-width:112px;height:59px;padding:7px 10px;color:#8a8884;font-size:11px}.control ha-icon{--mdc-icon-size:17px}.segments button.on{color:var(--accent)!important;border-color:color-mix(in srgb,var(--accent) 38%,transparent)!important;background:color-mix(in srgb,var(--accent) 10%,#232529)!important}.control.on{color:#f2c94c!important;border-color:rgba(242,201,76,.48)!important;background:rgba(242,201,76,.11)!important}.control small{display:block;margin-top:2px;color:inherit;font-size:9px}.target{margin:11px 0 15px;padding:15px 0 13px;text-align:center;border-top:1px solid rgba(255,255,255,.05);border-bottom:1px solid rgba(255,255,255,.05)}.label{color:#8a8884;font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase}.temp{display:grid;grid-template-columns:36px minmax(104px,auto) 36px;align-items:center;justify-content:center;gap:20px;margin:7px 0 4px}.value-edit{min-width:120px;padding:2px 8px;border:0;background:transparent}.temp strong{color:#ecebe7;font-size:56px;font-weight:300;line-height:1;letter-spacing:-.045em}.temp strong small{margin-left:3px;color:#8a8884;font-size:15px;font-weight:500;vertical-align:top}.temp button{width:36px;height:36px;padding:5px;border-radius:11px;background:#202227}.temp button ha-icon{--mdc-icon-size:18px}.temp.room-display{display:block}.temp button.value-edit{width:auto;height:auto;min-width:120px;padding:2px 8px;border:0;background:transparent}.target>small{color:#5e5d59;font-size:10px}.segments{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:3px;border:1px solid rgba(255,255,255,.06);border-radius:13px;background:rgba(255,255,255,.025)}.segments.fan{grid-template-columns:repeat(4,1fr)}.segments button{min-height:48px;padding:6px 4px;border-color:transparent;background:transparent}.segments ha-icon{display:block;margin:0 auto 4px;--mdc-icon-size:17px}.segments small{display:block;margin:auto;color:inherit;font-size:10px}.section{margin:15px 2px 7px}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.plain-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:14px;padding:9px 0;border-top:1px solid rgba(255,255,255,.05);border-bottom:1px solid rgba(255,255,255,.05)}.plain-stat{min-width:0;padding:2px 6px;text-align:center}.plain-stat small,.plain-stat b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.plain-stat small{color:#8a8884;font-size:9px;text-transform:uppercase;letter-spacing:.06em}.plain-stat b{margin-top:3px;color:#c2c0bb;font-size:12px}.target-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:10px}.metric{min-width:0;gap:9px;text-align:left;padding:9px 10px;border:1px solid rgba(255,255,255,.06);border-radius:11px;background:rgba(255,255,255,.018)}.metric ha-icon{flex:0 0 auto;color:#5e5d59;--mdc-icon-size:17px}.metric span{min-width:0}.metric small,.metric b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.metric small{color:#8a8884;font-size:10px}.metric b{margin-top:2px;color:#c2c0bb;font-size:12px}.target-choice{width:100%;color:#c2c0bb}.target-choice:disabled{opacity:1!important;cursor:not-allowed}.target-choice:disabled ha-icon,.target-choice:disabled small{opacity:.55}.target-choice[data-v="cooling"] b{color:#75c8ef}.target-choice[data-v="heating"] b{color:#f0a05f}.target-choice[data-v="cooling"].enabled,.target-choice[data-v="cooling"].enabled ha-icon,.target-choice[data-v="cooling"].enabled small{color:#75c8ef}.target-choice[data-v="cooling"].enabled{background:rgba(71,158,216,.12);border-color:rgba(117,200,239,.42)}.target-choice[data-v="heating"].enabled,.target-choice[data-v="heating"].enabled ha-icon,.target-choice[data-v="heating"].enabled small{color:#f0a05f}.target-choice[data-v="heating"].enabled{background:rgba(230,112,49,.12);border-color:rgba(240,160,95,.42)}.sparkline{height:89px;margin-top:10px;text-align:left}.sparkline svg{display:block;width:100%;height:60px;overflow:visible}.sparkline polyline{fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}.temperature-history{stroke:var(--accent);filter:drop-shadow(0 0 5px var(--glow))}.humidity-history{stroke:#c58cff;filter:drop-shadow(0 0 4px rgba(197,140,255,.28))}.graph-legend{display:flex;align-items:center;gap:12px;height:20px;color:#8a8884;font-size:9px}.graph-legend span:before{content:"";display:inline-block;width:12px;height:2px;margin-right:5px;vertical-align:middle;border-radius:2px}.temperature-line:before{background:var(--accent)}.humidity-line:before{background:#c58cff}.graph-legend small{margin-left:auto;color:#5e5d59;font-size:8px}.temp-dialog{width:min(360px,calc(100vw - 32px));padding:20px;border:1px solid rgba(255,255,255,.12);border-radius:16px;color:#ecebe7;background:#1b1d22;box-shadow:0 24px 70px rgba(0,0,0,.55)}.temp-dialog::backdrop{background:rgba(0,0,0,.66);backdrop-filter:blur(3px)}.dialog-title{margin:0 0 14px;font-size:17px;user-select:none;-webkit-user-select:none}.temp-dialog input{width:100%;padding:12px 14px;border:1px solid rgba(255,255,255,.12);border-radius:11px;outline:none;color:#ecebe7;background:#232529;font:500 22px/1.2 system-ui}.temp-dialog input:focus{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 18%,transparent)}.dialog-temperature{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;align-items:center;gap:8px}.dialog-temperature button{width:42px;height:42px;padding:6px}.dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.dialog-actions button{min-width:78px;min-height:44px;padding:10px 16px}.dialog-actions .save{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 42%,transparent);background:color-mix(in srgb,var(--accent) 10%,#232529)}.statuses{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px;border-top:1px solid rgba(255,255,255,.05)}.status{justify-content:space-between;min-width:0;min-height:34px;border-bottom:1px solid rgba(255,255,255,.05);color:#8a8884;font-size:10px}.status span{gap:5px}.status ha-icon{--mdc-icon-size:15px}.status b{color:#5e5d59;font-size:9px}.good{color:#74c69d!important}.bad{color:#f07373!important}.notice{margin-top:10px;padding:8px 10px;border:1px solid rgba(255,255,255,.05);border-radius:9px;color:#8a8884;background:rgba(255,255,255,.025);font-size:10px;line-height:1.4}button:not(:disabled){cursor:pointer}button:not(:disabled):hover{border-color:rgba(255,255,255,.16)}button:disabled:not(.on){opacity:.28}button:disabled.on{opacity:1}@media(max-width:520px){.card{padding:16px}.plain-stats{grid-template-columns:repeat(3,1fr)}.sub{display:none}.temp strong{font-size:52px}.segments.fan,.metrics{grid-template-columns:repeat(2,1fr)}.statuses{grid-template-columns:1fr}}
</style><article class="card ${m}"><header><div class="identity"><h2>${this.esc(this.c.title)}</h2></div><button class="control ${ctl?"on":""}" data-a="ctl"><ha-icon icon="mdi:home-automation"></ha-icon> ${ctl?"Enabled":"Disabled"}<small>HA control</small></button></header><section class="target"><div class="label">Room temperature</div><div class="temp room-display"><strong>${Number.isFinite(room)?room.toFixed(1).replace(".0",""):"—"}<small>${unit}</small></strong></div><div class="plain-stats">${this.plainStat("Humidity",this.fmt("humidity","%"),"humidity")}${this.plainStat("Active setpoint",this.fmt("active_setpoint","°C"),"active_setpoint")}${this.plainStat("User setpoint",this.fmt("user_setpoint","°C"),"user_setpoint")}</div><div class="target-buttons">${this.targetMetric("cooling","Cooling target","cooling_setpoint","mdi:snowflake")}${this.targetMetric("heating","Heating target","heating_setpoint","mdi:fire")}</div></section><div class="segments">${this.seg("mode",this.c.mode_options,this.pendingMode||state,!ctl)}</div><div class="section label">Fan mode</div><div class="segments fan">${this.seg("fan",this.c.fan_options,this.pendingFan||this.e("fan_command")?.state,!ctl)}</div><div class="section label">System status</div><div class="statuses">${this.status("economy","mdi:leaf","Economy")}${this.status("dehumidification","mdi:water-minus","Dehumidifying")}${this.status("cooling_output","mdi:snowflake","Cooling output")}${this.status("heating_output","mdi:fire","Heating output")}${this.status("alarm","mdi:alert-circle-outline","Alarm",true)}</div>${this.sparkline()}<dialog class="temp-dialog"><h3 class="dialog-title">Set target</h3><div class="dialog-temperature"><button type="button" data-a="dialog-step" data-v="-1"><ha-icon icon="mdi:minus"></ha-icon></button><input type="number" inputmode="decimal"><button type="button" data-a="dialog-step" data-v="1"><ha-icon icon="mdi:plus"></ha-icon></button></div><div class="dialog-actions"><button type="button" data-a="cancel-temp">Cancel</button><button type="button" class="save" data-a="save-temp">Set</button></div></dialog>${this.err?`<div class="notice"><b>Control error:</b> ${this.esc(this.err)}</div>`:""}${missing.length?`<div class="notice"><b>Check entity IDs:</b><br>${missing.map(x=>this.esc(x.join(": "))).join("<br>")}</div>`:""}</article>`;for(let group of this.shadowRoot.querySelectorAll(".plain-stats,.target-buttons,.statuses"))if(!group.children.length){if(group.classList.contains("statuses")&&group.previousElementSibling?.classList.contains("section"))group.previousElementSibling.remove();group.remove()}for(let button of this.shadowRoot.querySelectorAll("button[data-a]")){button.onpointerdown=e=>{this.pointerActive=true;clearTimeout(this.pointerTimer);this.pointerTimer=setTimeout(()=>{this.pointerActive=false},5000);if(button.dataset.a==="dialog-step")e.preventDefault()};button.onpointercancel=()=>{this.pointerActive=false;clearTimeout(this.pointerTimer)};button.onclick=e=>{this.pointerActive=false;clearTimeout(this.pointerTimer);e.stopPropagation();button.dataset.a==="ctl"?this.toggleControl():this.click(e)}}}}
if(!customElements.get("fwec2-thermostat-card"))customElements.define("fwec2-thermostat-card",FWECard);
window.customCards=window.customCards||[];window.customCards.push({type:"fwec2-thermostat-card",name:"FWEC2 Thermostat Card",description:"Daikin FWEC2 control card",preview:true});
console.info("FWEC2 Thermostat Card v"+V);

// HACS loads this resource once for both dashboard card types.
class FWEC2GroupCard extends HTMLElement {
  static scopes = { all: "All Thermostats", main_floor: "Main Floor", upstairs: "Upstairs" };
  static fields = {
    ha_control: { label: "HA control", domain: "switch", choices: { on: "Enable", off: "Release to thermostat" } },
    mode: { label: "Mode", domain: "select", choices: { off: "Off", heating: "Heating", cooling: "Cooling" } },
    fan_command: { label: "Fan", domain: "select", choices: { automatic: "Automatic", low: "Low", medium: "Medium", high: "High" } },
    cooling_setpoint: { label: "Cooling target", domain: "number" },
    heating_setpoint: { label: "Heating target", domain: "number" },
  };

  static getStubConfig() {
    return { title: "Thermostat Groups", thermostats: [] };
  }

  static getConfigElement() {
    return document.createElement("fwec2-thermostat-group-editor");
  }

  static getConfigForm() {
    const entityFields = Object.fromEntries(Object.entries(this.fields).map(([key, field]) => [
      key, { label: field.label, required: true, selector: { entity: { domain: field.domain } } },
    ]));
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        {
          name: "thermostats",
          selector: {
            object: {
              multiple: true,
              label_field: "name",
              description_field: "floor",
              fields: {
                name: { label: "Thermostat name", required: true, selector: { text: {} } },
                floor: {
                  label: "Floor",
                  required: true,
                  selector: {
                    select: {
                      mode: "dropdown",
                      options: Object.entries(this.scopes)
                        .filter(([value]) => value !== "all")
                        .map(([value, label]) => ({ value, label })),
                    },
                  },
                },
                entities: {
                  label: "Thermostat controls",
                  required: true,
                  selector: { object: { fields: entityFields } },
                },
              },
            },
          },
        },
      ],
      computeLabel: ({ name }) => name === "title" ? "Title" : "Thermostats",
      computeHelper: ({ name }) => name === "thermostats"
        ? "Add each thermostat once and choose its floor. All Thermostats includes both floors."
        : undefined,
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.scope = "all";
    this.draft = {};
  }

  setConfig(config) {
    const thermostats = config.thermostats ?? [];
    if (!Array.isArray(thermostats)) throw new Error("thermostats must be a list.");
    const used = new Map();
    for (const thermostat of thermostats) {
      if (!thermostat?.name || !["main_floor", "upstairs"].includes(thermostat.floor))
        throw new Error("Each thermostat needs a name and a floor of main_floor or upstairs.");
      for (const [key, field] of Object.entries(FWEC2GroupCard.fields)) {
        const entity = thermostat.entities?.[key];
        if (typeof entity !== "string" || !entity.startsWith(field.domain + "."))
          throw new Error(thermostat.name + ": choose a " + field.domain + " entity for " + field.label + ".");
        const existing = used.get(entity);
        if (existing) {
          const floors = FWEC2GroupCard.scopes;
          throw new Error(
            "Each thermostat can belong to only one floor. “" + existing.name + "” (" +
            floors[existing.floor] + ") and “" + thermostat.name + "” (" +
            floors[thermostat.floor] + ") both use " + entity + ". Edit or remove the duplicate entry."
          );
        }
        used.set(entity, thermostat);
      }
    }
    this.config = { ...config, thermostats };
    this.scope = "all";
    this.draft = {};
    this.review = null;
    this.message = "";
    this.render();
  }

  set hass(hass) {
    this.h = hass;
    if (!this.shadowRoot.firstChild) this.render();
  }

  getCardSize() { return 6; }

  targets() {
    return this.config.thermostats.filter(thermostat => this.scope === "all" || thermostat.floor === this.scope);
  }

  entity(id) {
    const item = this.h?.states?.[id];
    if (!item || ["unknown", "unavailable"].includes(item.state)) throw new Error(id + " is unavailable.");
    return item;
  }

  plan() {
    const { fields } = FWEC2GroupCard;
    const targets = this.targets();
    const changes = Object.keys(fields)
      .filter(key => this.draft[key] !== undefined && this.draft[key] !== "")
      .map(key => [key, this.draft[key]]);
    if (!targets.length || !changes.length) throw new Error("Select thermostats and enter at least one change.");
    const requested = this.draft.ha_control;
    const controls = changes.some(([key]) => key !== "ha_control");
    // Some ESP configurations apply commands asynchronously. Releasing control
    // in the same batch could stop pending thermostat changes from taking effect.
    if (requested === "off" && controls)
      throw new Error("Apply thermostat changes first. Release HA control in a separate batch.");
    return targets.map(thermostat => {
      const { entities, name } = thermostat;
      const control = this.entity(entities.ha_control).state;
      if (controls && control !== "on" && requested !== "on")
        throw new Error(name + ": enable HA control in this batch or change its settings separately.");
      const calls = [];
      const add = (id, service, data = {}) =>
        calls.push({ domain: id.split(".")[0], service, data: { entity_id: id, ...data } });
      if (requested === "on" && control !== "on") add(entities.ha_control, "turn_on");
      for (const [key, value] of changes) {
        if (key === "ha_control") continue;
        const id = entities[key];
        const { attributes } = this.entity(id);
        if (fields[key].domain === "number") {
          const number = Number(value);
          const { min, max, step, unit_of_measurement: unit } = attributes;
          const increments = (number - min) / step;
          if (unit !== "°C" || ![number, min, max, step].every(Number.isFinite) || step <= 0 ||
              number < min || number > max || Math.abs(increments - Math.round(increments)) > 0.000001)
            throw new Error(name + ": " + fields[key].label + " requires a supported °C value (" + min + "–" + max + ", step " + step + ").");
          add(id, "set_value", { value: number });
        } else {
          const overrides = key === "mode" ? thermostat.mode_options : thermostat.fan_options;
          const option = overrides?.[value] ?? fields[key].choices[value];
          if (!attributes.options?.includes(option))
            throw new Error(name + ": " + fields[key].label + " does not offer “" + option + "”.");
          add(id, "select_option", { option });
        }
      }
      if (requested === "off" && control !== "off") add(entities.ha_control, "turn_off");
      return { name, controlId: entities.ha_control, modeId: entities.mode, fanId: entities.fan_command, calls };
    });
  }

  async waitForState(id, expected, errorMessage) {
    for (let attempt = 0; attempt < 32; attempt++) {
      if (this.h?.states?.[id]?.state === expected) return;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw new Error(errorMessage);
  }

  async apply() {
    if (this.busy || !this.review) return;
    let plan;
    try {
      plan = this.plan();
      if (JSON.stringify(plan) !== JSON.stringify(this.review.plan))
        throw new Error("Thermostat state changed. Review the batch again.");
    } catch (error) {
      this.review = null;
      this.message = error.message;
      this.render();
      return;
    }
    this.review = null;
    this.busy = true;
    this.message = "Sending commands…";
    this.render();
    const errors = [];
    for (const thermostat of plan) {
      let sent = 0;
      try {
        for (const { domain, service, data } of thermostat.calls) {
          if (domain !== "switch" && this.entity(thermostat.controlId).state !== "on")
            throw new Error("HA control is off.");
          this.entity(data.entity_id);
          await this.h.callService(domain, service, data);
          sent++;
          if (service === "turn_on" && thermostat.calls.length > 1)
            await this.waitForState(thermostat.controlId, "on", "HA control did not report enabled.");
          // Older firmware builds construct the fan override from the current
          // power/mode. Let the mode settle before asking those builds for fan.
          if (data.entity_id === thermostat.modeId &&
              thermostat.calls.some(call => call.data.entity_id === thermostat.fanId))
            await this.waitForState(thermostat.modeId, data.option, "Mode did not report the requested value.");
        }
      } catch (error) {
        errors.push(thermostat.name + " (" + sent + "/" + thermostat.calls.length + " sent): " + error.message);
      }
    }
    this.busy = false;
    this.draft = {};
    this.message = errors.length
      ? "Some changes may have been applied. " + errors.join(" · ")
      : "Commands sent for " + plan.length + " thermostat" + (plan.length === 1 ? "." : "s.");
    this.render();
  }

  render() {
    if (!this.config) return;
    const { fields, scopes } = FWEC2GroupCard;
    const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    const targets = this.targets();
    const thermostatList = targets.length
      ? `<ul class="thermostats">${targets.map(item => `<li>${escape(item.name)}</li>`).join("")}</ul>`
      : "<p>No thermostats in this group. Assign thermostats in the card configuration.</p>";
    const draftCount = Object.values(this.draft).filter(value => value !== "").length;
    const disabled = this.busy || !targets.length ? "disabled" : "";
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:#ecebe7;font-family:-apple-system,BlinkMacSystemFont,"Manrope",system-ui,sans-serif}
        *{box-sizing:border-box}
        article{padding:20px;border:1px solid #ffffff1a;border-radius:20px;background:linear-gradient(180deg,#1b1d22,#181a1e);box-shadow:0 18px 45px #00000047}
        h2{font-size:17px;margin:0 0 14px} p{font-size:13px;color:#c2c0bb;line-height:1.5}
        .scopes,.fields{display:grid;gap:6px}.scopes{grid-template-columns:repeat(3,minmax(0,1fr))}
        .fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 16px}
        .thermostats{padding-inline-start:20px;margin:12px 0;color:#c2c0bb;font-size:13px;line-height:1.6}
        .field{display:grid;gap:6px;color:#c2c0bb;font-size:12px;min-width:0}.ha_control{grid-column:1/-1;color:#f2c94c}
        .cooling_setpoint{color:#75c8ef}.heating_setpoint{color:#f0a05f}
        button,select,input{font:inherit;color:#ecebe7;background:#232529;border:1px solid #ffffff1a;border-radius:11px;padding:10px;min-height:40px;min-width:0;color-scheme:dark}
        button{font-size:12px;cursor:pointer}button:disabled{opacity:.45;cursor:default}
        button[aria-pressed=true],.primary{color:#f2c94c;border-color:#f2c94c69;background:#f2c94c16}
        footer{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
        dialog{width:min(420px,calc(100vw - 32px));border:1px solid #ffffff26;border-radius:16px;background:#1b1d22;color:#ecebe7;padding:20px}
        dialog::backdrop{background:#000a}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:13px}dd{margin:0}
      </style>
      <article>
        <h2>${escape(this.config.title ?? "Thermostat Groups")}</h2>
        <div class="scopes" role="group" aria-label="Thermostat group">
          ${Object.entries(scopes).map(([key, label]) => `<button data-scope="${key}" aria-pressed="${this.scope === key}" ${this.busy ? "disabled" : ""}>${label}</button>`).join("")}
        </div>
        ${thermostatList}
        <div class="fields">
          ${Object.entries(fields).map(([key, field]) => `
            <label class="field ${key}">${field.label}
              ${field.choices ? `<select data-field="${key}" ${disabled}><option value="">Keep current</option>
                ${Object.entries(field.choices).map(([value, label]) => `<option value="${value}" ${this.draft[key] === value ? "selected" : ""}>${label}</option>`).join("")}
              </select>` : `<input data-field="${key}" type="number" step="any" aria-label="${field.label} in Celsius" placeholder="Keep current (°C)" value="${escape(this.draft[key])}" ${disabled}>`}
            </label>`).join("")}
        </div>
        ${this.message ? `<p role="status">${escape(this.message)}</p>` : ""}
        <footer><button class="primary" id="review" ${!draftCount || disabled ? "disabled" : ""}>Save Changes</button></footer>
      </article>
      <dialog aria-labelledby="confirm-title">
        <h2 id="confirm-title">Save these settings?</h2>
        ${this.review ? `<p><strong>${scopes[this.scope]}</strong> · ${targets.length} thermostat${targets.length === 1 ? "" : "s"}</p>
          ${thermostatList}
          <dl>${Object.entries(this.draft).filter(([, value]) => value !== "").map(([key, value]) =>
            `<dt>${fields[key].label}</dt><dd>${escape(fields[key].choices?.[value] ?? value + " °C")}</dd>`).join("")}</dl>` : ""}
        <footer><button id="cancel" autofocus>No</button><button class="primary" id="confirm">Yes</button></footer>
      </dialog>`;
    const root = this.shadowRoot;
    const reviewButton = root.getElementById("review");
    for (const button of root.querySelectorAll("[data-scope]")) {
      button.onclick = () => {
        if (button.dataset.scope === this.scope) return;
        this.scope = button.dataset.scope;
        this.review = null;
        this.message = "";
        this.render();
        this.shadowRoot.querySelector('[aria-pressed="true"]')?.focus();
      };
    }
    for (const input of root.querySelectorAll("[data-field]")) {
      input.oninput = () => {
        this.draft[input.dataset.field] = input.value;
        reviewButton.disabled = !Object.values(this.draft).some(value => value !== "");
      };
    }
    reviewButton.onclick = () => {
      try {
        this.review = { plan: this.plan() };
        this.message = "";
        this.render();
        this.shadowRoot.querySelector("dialog").showModal();
      } catch (error) {
        this.message = error.message;
        this.render();
      }
    };
    const dialog = root.querySelector("dialog");
    dialog.onclose = () => { this.review = null; reviewButton.focus(); };
    root.getElementById("cancel").onclick = () => dialog.close();
    root.getElementById("confirm").onclick = () => this.apply();
  }
}

class FWEC2GroupEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.formConfig = FWEC2GroupCard.getConfigForm();
    this.candidates = [];
  }

  setConfig(config) {
    this.config = config;
    if (!this.form) this.buildEditor();
    this.form.data = { ...config, thermostats: config.thermostats ?? [] };
    this.updatePicker();
  }

  set hass(hass) {
    this.h = hass;
    if (this.form) this.form.hass = hass;
  }

  buildEditor() {
    this.shadowRoot.innerHTML = `
      <style>
        section{display:grid;gap:8px;margin:8px 0 16px}
        label{display:grid;gap:4px}
        select,button{font:inherit;padding:8px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:6px}
        button{justify-self:start}button:enabled{cursor:pointer}button:disabled{opacity:.5}
        [hidden]{display:none}
      </style>
      <section aria-label="Import existing thermostats">
        <button id="load" type="button">Find existing FWEC2 cards</button>
        <span id="status" role="status"></span>
        <label id="source-field" hidden>Existing thermostat<select id="source"></select></label>
        <label id="floor-field" hidden>Floor<select id="floor"><option value="">Choose a floor</option>
          <option value="main_floor">Main Floor</option><option value="upstairs">Upstairs</option>
        </select></label>
        <button id="import" type="button" hidden disabled>Add thermostat</button>
      </section>
      <ha-form></ha-form>`;
    const root = this.shadowRoot;
    this.form = root.querySelector("ha-form");
    this.form.hass = this.h;
    this.form.schema = this.formConfig.schema;
    this.form.computeLabel = this.formConfig.computeLabel;
    this.form.computeHelper = this.formConfig.computeHelper;
    this.form.addEventListener("value-changed", event => {
      event.stopPropagation();
      this.saveConfig(event.detail.value);
    });
    root.getElementById("load").onclick = () => this.loadCards();
    root.getElementById("source").onchange = () => this.updateImportButton();
    root.getElementById("floor").onchange = () => this.updateImportButton();
    root.getElementById("import").onclick = () => this.addThermostat();
  }

  saveConfig(changes) {
    this.config = { ...this.config, ...changes };
    this.form.data = this.config;
    this.updatePicker();
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this.config }, bubbles: true, composed: true,
    }));
  }

  static collectCards(node, dashboard, result) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) this.collectCards(item, dashboard, result);
      return;
    }
    if (node.type === "custom:fwec2-thermostat-card") {
      const entities = {};
      for (const [key, { domain }] of Object.entries(FWEC2GroupCard.fields)) {
        const id = node.entities?.[key];
        if (typeof id !== "string" || !id.startsWith(domain + ".")) return;
        entities[key] = id;
      }
      result.push({
        dashboard,
        thermostat: {
          name: node.title || entities.ha_control.split(".")[1].replaceAll("_", " "),
          entities,
          ...(node.mode_options && { mode_options: { ...node.mode_options } }),
          ...(node.fan_options && { fan_options: { ...node.fan_options } }),
        },
      });
      return;
    }
    for (const child of Object.values(node)) this.collectCards(child, dashboard, result);
  }

  async loadCards() {
    const root = this.shadowRoot;
    const button = root.getElementById("load");
    const status = root.getElementById("status");
    button.disabled = true;
    status.textContent = "Looking for existing cards…";
    this.candidates = [];
    this.updatePicker();
    try {
      const dashboards = new Map([["", "Default dashboard"]]);
      const current = location.pathname.split("/")[1];
      if (current) dashboards.set(current, "Current dashboard");
      let unavailable = 0;
      try {
        const list = await this.h.callWS({ type: "lovelace/dashboards/list" });
        for (const dashboard of list) if (dashboard.url_path)
          dashboards.set(dashboard.url_path, dashboard.title || dashboard.url_path);
      } catch {
        unavailable++;
      }
      const sources = await Promise.allSettled(Array.from(dashboards, async ([path, name]) => ({
        name,
        config: await this.h.callWS({ type: "lovelace/config", ...(path && { url_path: path }) }),
      })));
      const found = [];
      for (const source of sources) {
        if (source.status === "fulfilled") {
          FWEC2GroupEditor.collectCards(source.value.config, source.value.name, found);
        } else if (source.reason?.code !== "config_not_found") {
          unavailable++;
        }
      }
      const unique = new Map();
      for (const item of found) {
        const key = JSON.stringify(item.thermostat.entities);
        if (!unique.has(key)) unique.set(key, item);
      }
      this.candidates = Array.from(unique.values()).sort((a, b) =>
        a.thermostat.name.localeCompare(b.thermostat.name));
      this.updatePicker();
      if (!this.candidates.length) status.textContent = "No configured FWEC2 cards found. You can choose the entities manually below.";
      if (unavailable) status.textContent += " Some dashboards could not be read.";
    } catch {
      status.textContent = "Dashboard cards could not be loaded. Try again or choose the entities manually.";
    } finally {
      button.disabled = false;
    }
  }

  updatePicker() {
    const root = this.shadowRoot;
    const source = root.getElementById("source");
    const assigned = new Set((this.config?.thermostats ?? []).flatMap(item => Object.values(item.entities ?? {})));
    source.replaceChildren(new Option("Choose a thermostat", ""));
    let available = 0;
    this.candidates.forEach(({ thermostat, dashboard }, index) => {
      if (Object.values(thermostat.entities).some(id => assigned.has(id))) return;
      source.add(new Option(thermostat.name + " · " + dashboard, String(index)));
      available++;
    });
    for (const id of ["source-field", "floor-field", "import"]) {
      root.getElementById(id).hidden = available === 0;
    }
    if (this.candidates.length || available) root.getElementById("status").textContent = available
      ? available + " thermostat" + (available === 1 ? "" : "s") + " available to import."
      : "All discovered thermostats have already been assigned.";
    this.updateImportButton();
  }

  updateImportButton() {
    const root = this.shadowRoot;
    root.getElementById("import").disabled =
      root.getElementById("source").value === "" || root.getElementById("floor").value === "";
  }

  addThermostat() {
    const root = this.shadowRoot;
    const source = root.getElementById("source").value;
    const floor = root.getElementById("floor").value;
    const thermostat = source === "" ? undefined : this.candidates[Number(source)]?.thermostat;
    if (!thermostat || !["main_floor", "upstairs"].includes(floor)) return;
    const existing = this.config.thermostats ?? [];
    const used = new Set(existing.flatMap(item => Object.values(item.entities ?? {})));
    if (Object.values(thermostat.entities).some(id => used.has(id))) return;
    root.getElementById("floor").value = "";
    this.saveConfig({ thermostats: [...existing, { ...thermostat, floor }] });
  }
}

if (!customElements.get("fwec2-thermostat-group-editor")) {
  customElements.define("fwec2-thermostat-group-editor", FWEC2GroupEditor);
}

if (!customElements.get("fwec2-thermostat-group-card")) {
  customElements.define("fwec2-thermostat-group-card", FWEC2GroupCard);
  window.customCards.push({
    type: "fwec2-thermostat-group-card",
    name: "FWEC2 Thermostat Group Card",
    description: "Review and apply thermostat settings by floor or across all configured thermostats",
    preview: true,
  });
}
































