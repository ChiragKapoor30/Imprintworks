import { useEffect, useRef, useState } from "react";
import { AlignLeft, AlignCenter, AlignRight, Bold, Minus, Plus, ArrowUp, ArrowDown, RotateCcw, ScanLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TEXT_SIZES, normalizeLine, fitSignature, type TextLine, type TextFitReport, type TextSize } from "@/lib/stamp-text";

function SizeControl({ number, size, onChange }: { number: number; size: TextSize; onChange: (size: number) => void }) {
  const [draft, setDraft] = useState(String(size));
  useEffect(() => setDraft(String(size)), [size]);
  const commit = () => { const next = Math.max(2, Math.min(40, Math.round((Number(draft) || 12) / 2) * 2)); setDraft(String(next)); onChange(next); };
  return <div className="space-y-2">
    <Label htmlFor={`font-size-${number}`}>Font size</Label>
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" aria-label={`Decrease line ${number} font size`} title="Decrease font size" disabled={size === 2} onClick={() => onChange(size - 2)}><Minus className="size-4" /></Button>
      <Input id={`font-size-${number}`} aria-label={`Line ${number} font size`} className="h-10 w-16 text-center" type="number" min={2} max={40} step={2} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} />
      <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" aria-label={`Increase line ${number} font size`} title="Increase font size" disabled={size === 40} onClick={() => onChange(size + 2)}><Plus className="size-4" /></Button>
      <Select value={String(size)} onValueChange={(value) => onChange(Number(value))}>
        <SelectTrigger aria-label={`Line ${number} font size presets`} className="h-10 min-w-0 flex-1"><SelectValue /></SelectTrigger>
        <SelectContent>{TEXT_SIZES.map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  </div>;
}

type Props = { lines: TextLine[]; visible: number[]; selected: number; reports: Record<number, TextFitReport>; onSelect: (number: number) => void; onChange: (number: number, patch: Partial<TextLine>) => void; onAdd: () => void; onRemove: (number: number) => void; onAutoFit: () => void; onReset: () => void; canAutoFit: boolean };

export function TextLineEditor(p: Props) {
  const cards = useRef<Record<number, HTMLDivElement | null>>({});
  const previousSelected = useRef(p.selected);
  useEffect(() => {
    if (previousSelected.current === p.selected) return;
    previousSelected.current = p.selected;
    cards.current[p.selected]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [p.selected]);

  return <section className="space-y-4" aria-label="Text line editor">
    <div className="flex items-center justify-between">
      <h2 className="font-medium">Text lines <span className="ml-2 text-sm text-muted-foreground">{p.visible.length}/6</span></h2>
      <Button variant="outline" size="sm" className="h-10" disabled={p.visible.length >= 6} onClick={p.onAdd}><Plus className="size-4" />Add line</Button>
    </div>
    <div className="space-y-3">
      {p.visible.map((number) => {
        const raw = p.lines[number - 1];
        if (!raw) return null;
        const line = normalizeLine(raw, number - 1);
        const selected = p.selected === number;
        const report = p.reports[number];
        const reduced = !!line.text && report?.signature === fitSignature(line, 1) && report.reduced;
        return <div key={number} ref={(element) => { cards.current[number] = element; }} data-line-card={number} className={`min-w-0 rounded-md border-l-2 py-3 pl-3 ${selected ? "border-primary bg-muted/30" : "border-border"}`}>
          <div className="flex items-center gap-2">
            <Label htmlFor={`t${number}`} className="w-10 shrink-0 text-xs">Line {number}</Label>
            <Input id={`t${number}`} aria-label={`Line ${number}`} placeholder="Optional text" maxLength={50} className="h-10 min-w-0" value={raw.text} onFocus={() => p.onSelect(number)} onChange={(e) => p.onChange(number, { text: e.target.value })} />
            <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" aria-label={`Remove line ${number}`} title={`Remove line ${number}`} disabled={p.visible.length === 1} onClick={() => p.onRemove(number)}><Trash2 className="size-4" /></Button>
          </div>
          {reduced && <p className="mt-1 text-xs text-muted-foreground">Reduced to fit</p>}
          <div className="mt-3 space-y-4 bg-muted/50 p-3" role="group" aria-label={`Line ${number} tools`}>
            <SizeControl number={number} size={line.size} onChange={(size) => p.onChange(number, { size })} />
            <div className="flex flex-wrap items-center gap-3">
              <div role="group" aria-label={`Line ${number} alignment`} className="flex gap-1">
                {([{ value: "left", Icon: AlignLeft }, { value: "center", Icon: AlignCenter }, { value: "right", Icon: AlignRight }] as const).map(({ value, Icon }) => <Button key={value} variant={line.alignment === value ? "default" : "outline"} size="icon" className="h-10 w-10" aria-label={`Line ${number} align ${value}`} title={`Align ${value}`} aria-pressed={line.alignment === value} onClick={() => p.onChange(number, { alignment: value })}><Icon className="size-4" /></Button>)}
              </div>
              <Button variant={line.bold ? "default" : "outline"} size="icon" className="h-10 w-10" aria-label={`Line ${number} bold`} title="Bold" aria-pressed={line.bold} onClick={() => p.onChange(number, { bold: !line.bold })}><Bold className="size-4" /></Button>
              <div className="ml-auto flex items-center gap-1">
                <span className="mr-1 text-xs text-muted-foreground">Nudge {line.nudge}%</span>
                <Button variant="outline" size="icon" className="h-10 w-10" aria-label={`Line ${number} nudge up`} title="Nudge up" disabled={line.nudge >= 10} onClick={() => p.onChange(number, { nudge: line.nudge + 1 })}><ArrowUp className="size-4" /></Button>
                <Button variant="outline" size="icon" className="h-10 w-10" aria-label={`Line ${number} nudge down`} title="Nudge down" disabled={line.nudge <= -10} onClick={() => p.onChange(number, { nudge: line.nudge - 1 })}><ArrowDown className="size-4" /></Button>
              </div>
            </div>
            <div className="space-y-1"><Label>Letter spacing <span className="text-muted-foreground">{line.tracking}%</span></Label><Slider aria-label={`Line ${number} letter spacing`} className="h-8" value={[line.tracking]} min={0} max={20} step={1} onValueChange={(values) => p.onChange(number, { tracking: values[0] ?? 0 })} /></div>
            <div className="space-y-1"><Label>Space above <span className="text-muted-foreground">{line.spaceAbove}%</span></Label><Slider aria-label={`Line ${number} space above`} className="h-8" value={[line.spaceAbove]} min={0} max={100} step={5} onValueChange={(values) => p.onChange(number, { spaceAbove: values[0] ?? 0 })} /></div>
          </div>
        </div>;
      })}
    </div>
    <div className="flex gap-2">
      <Button variant="outline" className="h-10" disabled={!p.canAutoFit} onClick={p.onAutoFit}><ScanLine className="size-4" />Auto-fit all</Button>
      <Button variant="ghost" className="h-10" onClick={p.onReset}><RotateCcw className="size-4" />Reset</Button>
    </div>
  </section>;
}
