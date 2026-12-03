// @vitest-environment jsdom
import React from 'react';
import {act} from 'react-dom/test-utils';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {StartupBoundary} from './StartupBoundary';
it('shows recovery without exposing an exception or modifying saved records',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const spy=vi.spyOn(console,'error').mockImplementation(()=>{});
  const box=document.createElement('div');document.body.append(box);const root=createRoot(box);
  localStorage.setItem('machiTakarabakoExp','320');
  function Broken():React.ReactNode {throw Error('private-error-details');}
  try {
    await act(async()=>root.render(<StartupBoundary><Broken/></StartupBoundary>));
    expect(box.textContent).toContain('再読み込み');expect(box.textContent).not.toContain('private-error-details');
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('320');
  } finally {await act(async()=>root.unmount());box.remove();spy.mockRestore();vi.unstubAllGlobals();}
});
it('keeps the normal screen unchanged',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const box=document.createElement('div');const root=createRoot(box);
 try {await act(async()=>root.render(<StartupBoundary><p>通常画面</p></StartupBoundary>));expect(box.textContent).toBe('通常画面');}
 finally {await act(async()=>root.unmount());vi.unstubAllGlobals();}
});
