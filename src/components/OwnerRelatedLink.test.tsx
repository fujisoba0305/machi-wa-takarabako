// @vitest-environment jsdom
import React,{act} from 'react';import {createRoot,type Root} from 'react-dom/client';import {Simulate} from 'react-dom/test-utils';import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {OwnerRelatedLink} from './OwnerRelatedLink';import {ownerRelatedLink} from '../services/relatedLinks';
vi.mock('../services/relatedLinks',()=>({ownerRelatedLink:vi.fn()}));
let root:Root,box:HTMLDivElement;const call=vi.mocked(ownerRelatedLink);
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);call.mockReset();box=document.createElement('div');document.body.append(box);root=createRoot(box);});
afterEach(async()=>{await act(async()=>root.unmount());box.remove();vi.unstubAllGlobals();});
async function mount(strict=false){await act(async()=>root.render(strict?<React.StrictMode><OwnerRelatedLink uid="owner" id={7}/></React.StrictMode>:<OwnerRelatedLink uid="owner" id={7}/>));}
async function input(text:string){await act(async()=>Simulate.change(box.querySelector('input')!,{target:{value:text}} as never));}
async function save(){await act(async()=>[...box.querySelectorAll('button')].find(b=>b.textContent?.includes('保存'))!.click());}
it('adds and deletes the URL immediately without a publication/consent request',async()=>{call.mockResolvedValueOnce({url:null,revision:'0'});await mount();await input('https://example.com/');call.mockResolvedValueOnce({url:'https://example.com/',revision:'1'});await save();expect(box.querySelector('a')?.href).toBe('https://example.com/');expect(call.mock.calls[1][3]).toMatchObject({treasureId:7,url:'https://example.com/',expectedRevision:'0'});await input('');call.mockResolvedValueOnce({url:null,revision:'2'});await save();expect(box.querySelector('a')).toBeNull();expect(call.mock.calls[2][3]?.url).toBeNull();});
it('does not submit dangerous links',async()=>{call.mockResolvedValueOnce({url:null,revision:'0'});await mount();await input('javascript:alert(1)');await save();expect(call).toHaveBeenCalledTimes(1);expect(box.textContent).toContain('http');});
it('retries an uncertain save using exactly the same operation, URL and revision',async()=>{call.mockResolvedValueOnce({url:null,revision:'0'});await mount();await input('https://example.com/');call.mockRejectedValueOnce(Error('通信結果を確認できません。'));await save();const op=call.mock.calls[1][3];expect(box.querySelector('input')?.disabled).toBe(true);call.mockResolvedValueOnce({url:'https://example.com/',revision:'1'});await save();expect(call.mock.calls[2][3]).toEqual(op);expect(box.querySelector('input')?.disabled).toBe(false);});
it('recovers from StrictMode effect cancellation and uses only the latest read',async()=>{call.mockImplementation(async(_u,_id,signal)=>{await Promise.resolve();if(signal.aborted)throw Error('aborted');return {url:'https://example.com/',revision:'1'};});await mount(true);expect(box.querySelector('input')?.disabled).toBe(false);expect(box.querySelector('a')?.href).toBe('https://example.com/');});
it('hides the delete button when no URL exists', async () => {
  call.mockResolvedValueOnce({ url: null, revision: '0' });
  await mount();

  const button = [...box.querySelectorAll('button')]
    .find(b => b.textContent === 'URLを削除');

  expect(button).toBeUndefined();
});

it('keeps the URL when deletion is cancelled', async () => {
  vi.stubGlobal('confirm', vi.fn(() => false));

  call.mockResolvedValueOnce({
    url: 'https://example.com/',
    revision: '1',
  });

  await mount();

  const button = [...box.querySelectorAll('button')]
    .find(b => b.textContent === 'URLを削除');

  expect(button).toBeDefined();

  await act(async () => button!.click());

  expect(call).toHaveBeenCalledTimes(1);
  expect(box.querySelector('a')?.href)
    .toBe('https://example.com/');
});

it('deletes the URL after confirmation', async () => {
  vi.stubGlobal('confirm', vi.fn(() => true));

  call.mockResolvedValueOnce({
    url: 'https://example.com/',
    revision: '1',
  });

  await mount();

  call.mockResolvedValueOnce({
    url: null,
    revision: '2',
  });

  const button = [...box.querySelectorAll('button')]
    .find(b => b.textContent === 'URLを削除');

  expect(button).toBeDefined();

  await act(async () => button!.click());

  expect(call.mock.calls[1][3]).toMatchObject({
    treasureId: 7,
    url: null,
    expectedRevision: '1',
  });

  expect(box.querySelector('a')).toBeNull();
  expect(box.querySelector('input')?.value).toBe('');
  expect(box.textContent).toContain('関連URLを削除しました。');

  expect(
    [...box.querySelectorAll('button')]
      .find(b => b.textContent === 'URLを削除')
  ).toBeUndefined();
});