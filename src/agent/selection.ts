import {create} from 'zustand';

export type WorkspaceSelection = {
  projectId:string; label:string; text:string;
  slideId?:string; ids?:string[]; blockId?:string; sheet?:number; row?:number; column?:number;
  replace?:(text:string)=>void;
};
export const useAgentSelection=create<{
  selection:WorkspaceSelection|null;
  setSelection:(selection:WorkspaceSelection|null)=>void;
}>((set)=>({selection:null,setSelection:selection=>set({selection})}));
