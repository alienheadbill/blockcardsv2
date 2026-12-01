/**
 * The script for the "Add to Blockcards" Shortcut's "Run JavaScript on Web Page" action.
 * It runs on the page already open in Safari and hands back a small page holding the site's
 * schema.org recipe data (exact name, servings, times, ingredients, steps), the recipe card's
 * name, the address and the visible text as a fallback. readShared() reads that.
 * One line so it pastes cleanly into the Shortcuts editor.
 */
export const SHORTCUT_SCRIPT =
  "var e=function(t){return String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\"/g,'&quot;')};" +
  "var q=document.querySelectorAll('script[type=\"application/ld+json\"]'),s='';" +
  "for(var i=0;i<q.length;i++)s+='<script type=\"application/ld+json\">'+q[i].textContent+'</scr'+'ipt>';" +
  "var n=document.querySelector('.wprm-recipe-name,.tasty-recipes-title,.mv-create-title,[class*=\"recipe-name\"],[class*=\"recipe-title\"]');" +
  "var h=document.querySelector('h1');" +
  "completion('<html><head><link rel=\"canonical\" href=\"'+e(location.href)+'\"><title>'+e(document.title)+'</title></head><body>'+s+" +
  "(n?'<div class=\"recipe-name\">'+e(n.innerText)+'</div>':'')+(h?'<h1>'+e(h.innerText)+'</h1>':'')+'<pre>'+e(document.body.innerText)+'</pre></body></html>');";
