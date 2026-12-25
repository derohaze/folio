import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { tooltipPosition } from '../../src/ui/tooltipPosition';

describe('Folio tooltips', () => {
  test('places tooltips on the requested side and flips near viewport edges', () => {
    const target = {left:10, top:20, right:30, bottom:40, width:20, height:20};
    expect(tooltipPosition(target, {width:80, height:24}, {width:300, height:200}, 'right'))
      .toEqual({left:38, top:18});
    expect(tooltipPosition(target, {width:80, height:24}, {width:300, height:200}, 'top'))
      .toEqual({left:8, top:48});
  });

  test('keeps native title tooltips out of HTML controls', () => {
    const violations: string[] = [];
    function visit(dir: string) {
      for (const entry of readdirSync(dir, {withFileTypes:true})) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) { visit(path); continue; }
        if (!path.endsWith('.tsx')) continue;
        const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
        function inspect(node: ts.Node) {
          if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            const tag = node.tagName.getText(file);
            if (/^[a-z][a-z0-9]*$/.test(tag) || tag === 'Menu.Trigger') {
              for (const prop of node.attributes.properties) {
                if (ts.isJsxAttribute(prop) && prop.name.getText(file) === 'title') violations.push(path);
              }
            }
          }
          ts.forEachChild(node, inspect);
        }
        inspect(file);
      }
    }
    visit('src');
    expect(violations).toEqual([]);
  });
});
