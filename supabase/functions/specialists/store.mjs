export function specialistStore(admin){
  async function rpc(name,args={}){
    const result=await admin.rpc(name,args).abortSignal(AbortSignal.timeout(10000));
    if(result.error)throw new Error('Directory storage could not complete the request');
    return result.data;
  }
  const service=(operation,payload)=>rpc('specialist_provider',{operation,payload});
  return {
    cacheGet:key=>service('cache_get',{key}),
    cachePut:(key,value,ttl)=>service('cache_put',{key,value,ttl}),
    claim:provider=>service('claim',{provider}),
    release:provider=>service('release',{provider}),
    import:businesses=>service('import',{businesses}),
    search:filters=>rpc('specialist_search',{filters}),
    profile:(slug,review_offset=0,review_sort='recent')=>rpc('specialist_profile',{target_slug:slug,review_offset,review_sort}),
  };
}
