import {describe,it,expect} from 'vitest';
import {submitContribution} from '../src/community/submission';

describe('confirmed community publication',()=>{
  const id='12345678-1234-4234-8234-123456789abc';
  it('requires a returned post identity before clearing or navigating',async()=>{
    expect(await submitContribution(Promise.resolve({data:{id},error:null}))).toEqual({id,error:''});
    expect((await submitContribution(Promise.resolve({data:null,error:null}))).error).toContain('did not confirm');
  });
  it.each([
    [{message:'Failed to fetch'},'connection'],
    [{message:'Please confirm your email'},'Confirm your email'],
    [{message:'JWT expired'},'Sign in again'],
    [{code:'42501',message:'row-level security'},'account'],
  ])('retains the draft with a useful failure message',async(error,expected)=>{
    const result=await submitContribution(Promise.resolve({data:null,error}));
    expect(result.id).toBe('');expect(result.error).toContain(expected);expect(result.error).toContain('draft');
  });
  it('handles thrown requests and accepts a queued guest contribution without inventing a post',async()=>{
    expect((await submitContribution(Promise.reject(new Error('Network unavailable')))).error).toContain('connection');
    expect(await submitContribution(Promise.resolve({data:{queued:true},error:null}),false)).toEqual({id:'',error:''});
  });
});
