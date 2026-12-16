/** نص الصفحات: «## » عنوان، «- » قائمة، وما عداه فقرات. لا يُقبل HTML. */
export function Prose({ text }: { text: string }) {
  return <div className="prose-zb">{text.replace(/\r/g, '').split(/\n{2,}|\n(?=## )/).flatMap((b, i) => {
    const ls = b.split('\n'); const out = [];
    if (ls[0].startsWith('## ')) out.push(<h2 key={i + 'h'}>{ls.shift()!.slice(3)}</h2>);
    const li = ls.filter((x) => x.startsWith('- ')), p = ls.filter((x) => x.trim() && !x.startsWith('- '));
    if (p.length) out.push(<p key={i + 'p'}>{p.join('\n')}</p>);
    if (li.length) out.push(<ul key={i + 'u'}>{li.map((x) => <li key={x}>{x.slice(2)}</li>)}</ul>);
    return out;
  })}</div>;
}
