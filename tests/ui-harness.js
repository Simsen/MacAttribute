// Click-through test for index.html. Run with: ./scripts/test-ui.sh

window.__log=[];window.__err=[];
window.addEventListener("error",e=>__err.push(e.message+" @"+e.lineno));
const realDl=window.URL.createObjectURL;window.__dl=[];
HTMLAnchorElement.prototype.click=function(){__dl.push(this.download);};
window.confirm=()=>true;
window.addEventListener("load",()=>setTimeout(()=>{
 const ok=(c,m)=>__log.push((c?"PASS ":"FAIL ")+m);
 const $=id=>document.getElementById(id), qs=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
 const click=el=>el&&el.dispatchEvent(new MouseEvent("click",{bubbles:true}));
 const type=(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));};
 try{
 ok(qa("nav.tabs button").length===5,"5 nav cards");
 // 1,2 library + search
 ok(qa(".item").length===18,"library lists 18");
 type($("q"),"filevault");ok(qa(".item").length===1,"search filters to 1");type($("q"),"");
 click(qs('[data-cat="Security"]'));ok(qa(".item").length===5,"category filter Security=5");click(qs('[data-cat="All"]'));
 // version history
 click(qs('.item[data-id="security-filevault"]'));ok($("detail").textContent.includes("v1.0.1")&&$("detail").textContent.includes("Tenant runs v1.0.0"),"filevault detail shows changelog + tenant version");
 // 15 export single
 click(qs('[data-act="dl"]'));ok(__dl.includes("security-filevault.zsh"),"download script");
 // 5 local test
 click(qs('[data-act="test"]'));ok($("scrim").classList.contains("on"),"test modal opens");
 ok($("dialog").textContent.includes("sudo"),"root attr uses sudo");
 type($("tout"),"On");ok(qa("#tchecks .no").length===0,"valid output passes");
 type($("tout"),"zsh: read-only variable: status");ok(qa("#tchecks .no").length>0,"error output flagged");
 click(qs('[data-act="close"]'));
 click(qs('.item[data-id="hardware-battery-cycles"]'));click(qs('[data-act="test"]'));type($("tout"),"abc");ok(qa("#tchecks .no").length===1,"integer type check");click(qs('[data-act="close"]'));
 // 9 bulk
 click(qs('[data-pick="dev-rosetta"]'));click(qs('[data-pick="dev-homebrew"]'));
 ok($("bulk").textContent.includes("2 selected"),"bulk bar shows 2 selected");
 click(qs('[data-act="bulkdl"]'));ok(__dl.includes("macattribute-bundle.json"),"bulk export bundle");
 // 7,8 deploy modal
 click(qs('[data-act="bulkdeploy"]'));ok($("dialog").textContent.includes("Deploy 2 attributes"),"bulk deploy dialog");
 ok($("dgo").disabled,"deploy disabled until confirmed");
 click(qs('#dinc [data-g="Developers – Mac"]'));click($("dconfirm"));ok(!$("dgo").disabled,"confirm enables deploy");
 click($("dgo"));ok(location.hash==="#deploy","switched to deployments");
 ok(qa("#deploybody tbody tr").length>=7,"7 deployed rows");
 // 11 device results
 click(qs('[data-dsel="security-filevault"]'));ok(qa("#rbody tr").length===24,"filevault results 24 devices");
 ok($("rbody").textContent.includes("read-only variable"),"old filevault shows failure");
 $("rstate").value="failed";$("rstate").dispatchEvent(new Event("change",{bubbles:true}));ok(qa("#rbody .st.bad").length===qa("#rbody tr").length,"state filter");
 click(qs('[data-act="rcsv"]'));ok(__dl.some(d=>d.endsWith("-results.csv")),"results csv");
 // 16 version diff + update
 click(qs('[data-dtab="version"]'));ok(qa(".diff .add").length>0&&qa(".diff .del").length>0,"diff shows changes");
 click(qs('[data-act="upd1"]'));click(qs('[data-dsel="security-filevault"]'));ok(!$("rbody").textContent.includes("read-only"),"after update no failures");
 // 8 assignments edit
 click(qs('[data-dtab="assign"]'));click(qs('[data-ainc="Finance – Mac"]'));click(qs('[data-act="saveassign"]'));ok($("deploybody").textContent.includes("Finance – Mac"),"assignment saved");
 click(qs('[data-act="updall"]'));ok(!$("deploybody").textContent.includes("Update all"),"update all clears updates");
 click(qs('[data-act="depexport"]'));ok(__dl.includes("intune-custom-attributes.json"),"tenant export");
 click(qs('[data-act="remove"]'));
 // 10 packs
 click(qs('nav [data-v="packs"]'));ok(qa("#packlist .card").length===5,"5 packs");
 click(qs('[data-act="packreview"]'));ok(qa("#dialog pre").length>=2,"pack review lists scripts");click(qs('[data-act="close"]'));
 click(qs('[data-act="packdeploy"]'));ok($("dialog").textContent.includes("attributes"),"pack deploy dialog");click(qs('[data-act="close"]'));
 // 3,4,14 builder
 click(qs('nav [data-v="builder"]'));ok($("bout").textContent.includes("PlistBuddy"),"template generates");
 type($("f-path"),"/Applications/It's \"$(rm -rf ~)\".app");ok($("bout").textContent.includes("'/Applications/It'\\''s"),"input shell-quoted");
 click(qs('#bmode [data-m="jamf"]'));click($("jamfex"));
 ok(!$("bout").textContent.includes("<result>")&&$("bout").textContent.includes('echo "$v"'),"jamf result tags removed");
 ok($("bnm").value==="Microsoft Edge Version","jamf name imported");
 ok(qa("#bchanges .warn").length>=1,"jamf warns on relative binaries");
 type($("jamfin"),'<extensionAttribute><displayName>X</displayName><dataType>date</dataType><scriptContentsMac>/usr/local/jamf/bin/jamf recon; echo "<result>$(date)</result>"</scriptContentsMac></extensionAttribute>');
 ok($("btype").textContent==="date"&&$("bchanges").textContent.includes("ISO 8601")&&$("bchanges").textContent.includes("jamf binary"),"jamf date + jamf binary warnings");
 click($("bdeploy"));click($("dconfirm"));click($("dgo"));ok($("deploybody").textContent.includes("custom"),"builder custom deploy appears");
 // 12,13 fleet + custom views
 click(qs('nav [data-v="fleet"]'));ok(qa("#fbody tr").length===24,"fleet 24 rows");
 click(qs('#fhead th[data-s="name"]'));
 click(qs('[data-act="editview"]'));click(qs('[data-col="dev-homebrew"]'));type($("vname"),"My audit");click(qs('[data-act="saveview"]'));
 ok($("savedview").value==="My audit"&&$("fhead").textContent.includes("Homebrew"),"custom view saved + used");
 click(qs('[data-act="fcsv"]'));ok(__dl.some(d=>d.startsWith("fleet-my-audit")),"fleet csv download");
 click(qs('[data-act="delview"]'));ok($("savedview").value==="Security Overview","custom view deleted");
 // 6 sign out/in gating
 click($("signout"));ok($("fleetbody").textContent.includes("Sign in"),"signed out gates fleet");
 click(qs('[data-act="signin"]'));ok(qa("#fbody tr").length===24,"sign in restores");
 }catch(e){__err.push("HARNESS "+e.message+" "+e.stack.split("\n")[1]);}
 const pre=document.createElement("pre");pre.id="__out";pre.textContent=__log.join("\n")+"\nERRORS:\n"+__err.join("\n");document.body.appendChild(pre);
},50));
