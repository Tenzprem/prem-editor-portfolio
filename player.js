function source(v){
 const u=v.canonicalUrl,id=u.split('/').filter(Boolean).pop()
 switch(v.provider){
 case 'youtube':return 'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1&rel=0'
 case 'tiktok':return 'https://www.tiktok.com/player/v1/'+id+'?autoplay=1'
 case 'instagram':return u+'embed/'
 case 'facebook':return 'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(u)+'&show_text=false&autoplay=true'
 default:return 'assets/'+v.embed
 }
}
