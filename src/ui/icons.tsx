import React from 'react';
import {
  Layers, PanelLeft, ChevronRight, ChevronLeft, ChevronDown, SquarePen, Plus, FileText, FolderOpen,
  FolderPlus, Folder, MoreHorizontal, Eye, Download, CheckCircle2, Pencil, Bold, Italic, Strikethrough,
  List, ListOrdered, Quote, Undo2, Redo2, X, Trash2, CircleHelp, Table2, LayoutTemplate, ImagePlus,
  RefreshCw, Settings, Languages, FolderInput, ZoomIn, ZoomOut, Maximize2, FileOutput, Move,
  type LucideIcon
} from 'lucide-react';

type Props = { size?: number; className?: string; strokeWidth?: number };
function icon(Icon: LucideIcon) {
  return function AppIcon({ size = 16, className, strokeWidth = 1.65 }: Props) {
    return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true"/>;
  };
}
export const LayersIcon = icon(Layers), Panel = icon(PanelLeft), Right = icon(ChevronRight),
  Left = icon(ChevronLeft), Down = icon(ChevronDown), Edit = icon(SquarePen), PlusIcon = icon(Plus),
  File = icon(FileText), FolderOpenIcon = icon(FolderOpen), FolderAdd = icon(FolderPlus), FolderIcon = icon(Folder),
  More = icon(MoreHorizontal), EyeIcon = icon(Eye), DownloadIcon = icon(Download), Check = icon(CheckCircle2),
  PencilIcon = icon(Pencil), BoldIcon = icon(Bold), ItalicIcon = icon(Italic), Strike = icon(Strikethrough),
  ListIcon = icon(List), Ordered = icon(ListOrdered), QuoteIcon = icon(Quote), Undo = icon(Undo2), Redo = icon(Redo2),
  XIcon = icon(X), Trash = icon(Trash2), Help = icon(CircleHelp), Table = icon(Table2), Layout = icon(LayoutTemplate),
  ImagePlusIcon = icon(ImagePlus), Refresh = icon(RefreshCw), SettingsIcon = icon(Settings), Language = icon(Languages),
  MoveIcon = icon(FolderInput), ZoomInIcon = icon(ZoomIn), ZoomOutIcon = icon(ZoomOut), Expand = icon(Maximize2),
  Export = icon(FileOutput), Drag = icon(Move);
export { LayersIcon as Layers, PlusIcon as Plus, FolderOpenIcon as FolderOpen, FolderIcon as Folder,
  EyeIcon as Eye, DownloadIcon as Download, PencilIcon as Pencil, BoldIcon as Bold, ItalicIcon as Italic,
  ListIcon as List, QuoteIcon as Quote, XIcon as X, ImagePlusIcon as ImagePlus, SettingsIcon as Settings,
  MoveIcon as Move, ZoomInIcon as ZoomIn, ZoomOutIcon as ZoomOut };
