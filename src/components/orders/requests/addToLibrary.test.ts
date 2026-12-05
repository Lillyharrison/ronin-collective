import { describe, expect, it } from 'vitest';
import { extractAmazonCode } from '@/lib/amazonCart';
import { addToLibraryArgs } from './addToLibrary';
describe('Amazon code extraction',()=>{
 it.each([['https://www.amazon.com/Some-Thing/dp/B0ABCDEF12/ref=x','B0ABCDEF12'],['https://amazon.co.uk/gp/product/b0abcdef12','B0ABCDEF12'],['https://www.amazon.com/gp/aw/d/B0ABCDEF12?th=1','B0ABCDEF12'],['https://www.amazon.es/s?asin=B0ABCDEF12','B0ABCDEF12'],['b0abcdef12','B0ABCDEF12']])('%s',(input,output)=>expect(extractAmazonCode(input)).toBe(output));
 it.each(['','soap','B0ABC','https://example.com/dp/B0ABCDEF12','https://www.amazon.com/dp/B0ABC'])('rejects %s',input=>expect(extractAmazonCode(input)).toBeNull());
});
describe('legacy add-to-library arguments',()=>{
 it('preserves the existing-item RPC shape',()=>expect(addToLibraryArgs('r1',{name:' Soap ',category:'',size:'',defaultQuantity:'2',asin:'B0ABCDEF12',allHouses:true,substitutions:true,aliases:['soap',' ']})).toEqual({_request_id:'r1',_name:'Soap',_category:'other',_size:null,_default_quantity:'2',_asin:'B0ABCDEF12',_website_url:null,_all_houses:true,_substitutions_allowed:true,_aliases:['soap'],_use_existing_item:null,_notes:null}));
});
