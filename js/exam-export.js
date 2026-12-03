/* =========================================
   시험지 · 정답지 파일 만들기 (MD · PDF · 워드 · 한글)
   - 인터넷 서버 없이 브라우저 안에서 파일을 만든다 (더블클릭으로 열어도 동작)
   - PDF 도구·글꼴, 한글 양식은 내려받기를 누를 때만 읽는다
   - 문제 목록은 toBlocks() 한 곳에서 만들고, 형식마다 모양만 입힌다
   ========================================= */
(function (root) {
  const MARK = ['①', '②', '③', '④', '⑤'];
  const SITE = '예랑 우주과학 탐구실';
  const KIND_NAME = { paper: '시험지', key: '정답지', both: '시험지+정답지' };

  // ---------- 시험지 번호: 같은 문제 묶음이면 늘 같은 번호 ----------
  function codeOf(ids) {
    let h = 2166136261;
    for (const c of ids.join(',')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) { s += A[h % 32]; h = Math.floor(h / 32); }
    return s;
  }

  // ---------- 1) 공통 문서 내용 (블록 목록) ----------
  // 블록: title, info, name, sec, q, opt, h2, grid, ans, exp, whead, wrong, page
  // group: 한 쪽에 같이 있어야 하는 블록 묶음 (문제 + 보기 등)
  function toBlocks(items, ids, kind, opt) {
    opt = opt || {};
    const code = codeOf(ids);
    const qs = ids.map((id, i) => Object.assign({ n: i + 1 }, items[id]));
    const minutes = ids.length * (opt.minPerQ || 1);
    const out = [];
    const parts = kind === 'both' ? ['paper', 'key'] : [kind];
    parts.forEach((part, pi) => {
      if (pi) out.push({ t: 'page' });
      out.push({ t: 'title', text: `${SITE} · 우주과학 ${KIND_NAME[part]}` });
      out.push({ t: 'info', text: `시험지 번호 ${code} · ${ids.length}문항 · 5지선다 · 중학교 과학 수준` + (part === 'paper' ? ` · 시험 시간 ${minutes}분` : '') });
      if (part === 'paper') {
        out.push({ t: 'name', text: '이름 ______________    날짜 ____________    점수 ________' });
        let last = null;
        qs.forEach(q => {
          const g = [];
          if (q.cat !== last) { g.push({ t: 'sec', text: q.cat }); last = q.cat; }
          g.push({ t: 'q', pre: q.n + '. ', text: q.q });
          q.o.forEach((o, k) => g.push({ t: 'opt', pre: MARK[k] + ' ', text: o }));
          out.push({ t: 'group', items: g });
        });
      } else {
        out.push({ t: 'h2', text: '정답 한눈에 보기' });
        out.push({ t: 'grid', cells: qs.map(q => [q.n, MARK[q.a]]) });
        out.push({ t: 'h2', text: '해설과 오답풀이' });
        qs.forEach(q => {
          const g = [
            { t: 'q', pre: q.n + '. ', text: q.q },
            { t: 'ans', pre: '정답 ', text: `${MARK[q.a]} ${q.o[q.a]}` },
            { t: 'exp', pre: '해설 ', text: q.e },
            { t: 'whead', text: '오답풀이 (틀린 보기가 왜 틀렸는지)' }
          ];
          q.o.forEach((o, k) => {
            if (k !== q.a) g.push({ t: 'wrong', pre: MARK[k] + ' ', text: `${o} → ${q.w[k] || '이 보기는 정답이 아니에요.'}` });
          });
          out.push({ t: 'group', items: g });
        });
      }
    });
    return { code, blocks: out };
  }
  const flat = blocks => blocks.flatMap(b => b.t === 'group' ? b.items : [b]);

  // ---------- 2) MD ----------
  function toMarkdown(doc) {
    const L = [];
    flat(doc.blocks).forEach(b => {
      switch (b.t) {
        case 'page': L.push('', '---', ''); break;
        case 'title': L.push(`# ${b.text}`, ''); break;
        case 'info': L.push(b.text, ''); break;
        case 'name': L.push(b.text, ''); break;
        case 'sec': L.push('', `## [${b.text}]`, ''); break;
        case 'h2': L.push('', `## ${b.text}`, ''); break;
        case 'q': L.push('', `**${b.pre.trim()}** ${b.text}`, ''); break;
        case 'opt': L.push(`- ${b.pre}${b.text}`); break;
        case 'grid':
          for (let i = 0; i < b.cells.length; i += 10) {
            const row = b.cells.slice(i, i + 10);
            L.push(`- **${row[0][0]}~${row[row.length - 1][0]}번** ` + row.map(c => `${c[0]}.${c[1]}`).join('  '));
          }
          break;
        case 'ans': L.push(`- **${b.pre}${b.text}**`); break;
        case 'exp': L.push(`- **${b.pre.trim()}** ${b.text}`); break;
        case 'whead': L.push(`- **${b.text}**`); break;
        case 'wrong': L.push(`  - ${b.pre}${b.text}`); break;
      }
    });
    return L.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  // ---------- 3) ZIP (워드·한글 파일은 ZIP 묶음) ----------
  const enc = s => new TextEncoder().encode(s);
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(d) { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  // 압축 없이(stored) 묶는다. 워드·한글 모두 문제없이 연다.
  function zip(files) {
    const chunks = [], central = [];
    let off = 0;
    files.forEach(f => {
      const name = enc(f.name), data = typeof f.data === 'string' ? enc(f.data) : f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      chunks.push(new Uint8Array(h.buffer), name, data);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    const csize = central.reduce((s, a) => s + a.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    const all = chunks.concat(central, [new Uint8Array(e.buffer)]);
    const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
    let p = 0; all.forEach(a => { out.set(a, p); p += a.length; });
    return out;
  }
  const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------- 4) 워드 (.docx) ----------
  function toDocx(doc, title) {
    const FONT = '맑은 고딕';
    const run = (text, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
    const para = (runs, o = {}) => `<w:p><w:pPr>${o.keep ? '<w:keepNext/>' : ''}${o.pageBefore ? '<w:pageBreakBefore/>' : ''}${o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="8896B3"/></w:pBdr>' : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 40 : o.after}"/>${o.ind ? `<w:ind w:left="${o.ind}" w:hanging="${o.hang || 0}"/>` : ''}${o.center ? '<w:jc w:val="center"/>' : ''}</w:pPr>${runs}</w:p>`;
    const body = [];
    let pageNext = false;
    const emit = (b, keep) => {
      const pb = pageNext; pageNext = false;
      const k = { keep, pageBefore: pb };
      switch (b.t) {
        case 'page': pageNext = true; return;
        case 'title': return body.push(para(run(b.text, { b: true, sz: 32 }), { ...k, center: true, after: 60 }));
        case 'info': return body.push(para(run(b.text, { sz: 19, color: '555555' }), { ...k, center: true, after: 120 }));
        case 'name': return body.push(para(run(b.text, { sz: 21 }), { ...k, center: true, after: 200, border: true }));
        case 'sec': return body.push(para(run(`[${b.text}]`, { b: true, sz: 24, color: '1F4E79' }), { ...k, keep: true, before: 280, after: 80, border: true }));
        case 'h2': return body.push(para(run(b.text, { b: true, sz: 26, color: '1F4E79' }), { ...k, keep: true, before: 280, after: 100, border: true }));
        case 'q': return body.push(para(run(b.pre, { b: true }) + run(b.text), { ...k, before: 180, after: 60, ind: 360, hang: 360 }));
        case 'opt': return body.push(para(run(b.pre + b.text), { ...k, after: 20, ind: 720, hang: 300 }));
        case 'ans': return body.push(para(run(b.pre, { b: true, color: '1F7A3A' }) + run(b.text, { b: true, color: '1F7A3A' }), { ...k, after: 30, ind: 360 }));
        case 'exp': return body.push(para(run(b.pre, { b: true }) + run(b.text), { ...k, after: 30, ind: 360 }));
        case 'whead': return body.push(para(run(b.text, { b: true, sz: 19, color: '9C2B2B' }), { ...k, after: 10, ind: 360 }));
        case 'wrong': return body.push(para(run(b.pre + b.text, { sz: 19 }), { ...k, after: 10, ind: 720, hang: 300 }));
        case 'grid': {
          const cell = (t, shade) => `<w:tc><w:tcPr><w:tcW w:w="900" w:type="dxa"/>${shade ? '<w:shd w:val="clear" w:color="auto" w:fill="E8ECF5"/>' : ''}</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/><w:jc w:val="center"/></w:pPr>${run(t, { b: !shade, sz: shade ? 17 : 22 })}</w:p></w:tc>`;
          let rows = '';
          for (let i = 0; i < b.cells.length; i += 10) {
            const r = b.cells.slice(i, i + 10);
            while (r.length < 10) r.push(['', '']);
            rows += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map(c => cell(String(c[0]), true)).join('')}</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map(c => cell(c[1], false)).join('')}</w:tr>`;
          }
          const bd = v => `<w:${v} w:val="single" w:sz="4" w:color="8896B3"/>`;
          return body.push(`<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(bd).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${'<w:gridCol w:w="900"/>'.repeat(10)}</w:tblGrid>${rows}</w:tbl>`);
        }
      }
    };
    doc.blocks.forEach(b => {
      if (b.t === 'group') b.items.forEach((x, i) => emit(x, i < b.items.length - 1));
      else emit(b, false);
    });
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const document = `${head}<w:document ${W}><w:body>${body.join('')}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:eastAsia="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    const footer = `${head}<w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run(`${title} · ${doc.code} · `, { sz: 16, color: '777777' })}<w:r><w:rPr><w:color w:val="777777"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="777777"/><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="777777"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="777777"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="777777"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>${run(' 쪽', { sz: 16, color: '777777' })}</w:p></w:ftr>`;
    return zip([
      { name: '[Content_Types].xml', data: `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>` },
      { name: '_rels/.rels', data: `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>` },
      { name: 'word/_rels/document.xml.rels', data: `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>` },
      { name: 'word/document.xml', data: document },
      { name: 'word/styles.xml', data: styles },
      { name: 'word/footer1.xml', data: footer }
    ]);
  }

  // ---------- 5) 한글 (.hwpx) ----------
  // 글자 모양(charPr)·문단 모양(paraPr) 번호는 js/hwpx-header.js(보고서 양식)에 정의된 것
  const HW = {
    title: [7, 20], info: [0, 20], name: [0, 20], sec: [13, 27], h2: [8, 0],
    q: [9, 0], opt: [0, 24], ans: [9, 24], exp: [0, 24], whead: [9, 24], wrong: [11, 25], grid: [0, 0], blank: [0, 0]
  };
  const NS = 'xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf/" xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" xmlns:epub="http://www.idpf.org/2007/ops" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"';
  const SECPR = '<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0"><hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/><hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/><hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/><hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/><hp:pagePr landscape="WIDELY" width="59528" height="84186" gutterType="LEFT_ONLY"><hp:margin header="2835" footer="2835" gutter="0" left="5669" right="5669" top="4252" bottom="4252"/></hp:pagePr><hp:footNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="EACH_COLUMN" beneathText="0"/></hp:footNotePr><hp:endNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="14692344" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="END_OF_DOCUMENT" beneathText="0"/></hp:endNotePr><hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill><hp:pageBorderFill type="EVEN" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill><hp:pageBorderFill type="ODD" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill></hp:secPr><hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>';
  function toHwpx(doc, header, title) {
    let pid = 1000, pageNext = false;
    const ps = [];
    const p = (kind, text, first) => {
      const [cp, pp] = HW[kind];
      const pb = pageNext ? 1 : 0; pageNext = false;
      ps.push(`<hp:p id="${pid++}" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="${pb}" columnBreak="0" merged="0">${first ? `<hp:run charPrIDRef="0">${SECPR}</hp:run>` : ''}<hp:run charPrIDRef="${cp}"><hp:t>${xml(text)}</hp:t></hp:run></hp:p>`);
    };
    let first = true;
    flat(doc.blocks).forEach(b => {
      const f = first; first = false;
      switch (b.t) {
        case 'page': pageNext = true; if (f) p('blank', '', true); return;
        case 'sec': case 'h2': p('blank', '', f); return p(b.t, b.t === 'sec' ? `[${b.text}]` : b.text);
        case 'q': p('blank', '', f); return p('q', b.pre + b.text);
        case 'grid':
          for (let i = 0; i < b.cells.length; i += 10) p('grid', b.cells.slice(i, i + 10).map(c => `${c[0]}. ${c[1]}`).join('    '), f && i === 0);
          return;
        case 'title': case 'info': case 'name': case 'whead': return p(b.t, b.text, f);
        default: return p(b.t, (b.pre || '') + b.text, f);
      }
    });
    const head = "<?xml version='1.0' encoding='UTF-8'?>";
    const section = `${head}<hs:sec ${NS}>${ps.join('')}</hs:sec>`;
    const hpf = `${head}<opf:package ${NS} version="" unique-identifier="" id=""><opf:metadata><opf:title>${xml(title)}</opf:title><opf:language>ko</opf:language><opf:meta name="creator" content="text">${SITE}</opf:meta></opf:metadata><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>`;
    const preview = flat(doc.blocks).filter(b => b.text).slice(0, 40).map(b => (b.pre || '') + b.text).join('\r\n');
    return zip([
      { name: 'mimetype', data: 'application/hwp+zip' },
      { name: 'version.xml', data: `${head}<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="1" buildNumber="0" os="1" xmlVersion="1.5" application="Hancom Office Hangul" appVersion="13, 0, 0, 1408 WIN32LEWindows_10"/>` },
      { name: 'Contents/header.xml', data: header },
      { name: 'Contents/section0.xml', data: section },
      { name: 'Preview/PrvText.txt', data: preview },
      { name: 'settings.xml', data: `${head}<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>` },
      { name: 'META-INF/container.xml', data: `${head}<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>` },
      { name: 'META-INF/manifest.xml', data: `${head}<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>` },
      { name: 'Contents/content.hpf', data: hpf }
    ]);
  }

  // ---------- 6) PDF (jsPDF + 나눔스퀘어) ----------
  function toPdf(doc, jsPDF, fonts, title) {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    pdf.addFileToVFS('NanumSquareR.ttf', fonts.r); pdf.addFont('NanumSquareR.ttf', 'NS', 'normal');
    pdf.addFileToVFS('NanumSquareB.ttf', fonts.b); pdf.addFont('NanumSquareB.ttf', 'NS', 'bold');
    const PW = 210, PH = 297, ML = 18, MR = 18, MT = 18, MB = 20, W = PW - ML - MR;
    const LH = pt => pt * 0.3528 * 1.55;
    // 블록 모양: 글자 크기, 굵기, 색, 들여쓰기, 위·아래 여백
    const S = {
      title: { pt: 16, b: 1, center: 1, after: 1.5 },
      info: { pt: 9, color: [90, 90, 90], center: 1, after: 3 },
      name: { pt: 10.5, center: 1, after: 2, line: 1 },
      sec: { pt: 12, b: 1, color: [31, 78, 121], before: 5, after: 2, line: 1 },
      h2: { pt: 12.5, b: 1, color: [31, 78, 121], before: 5, after: 2.5, line: 1 },
      q: { pt: 10.5, b: 0, before: 3.2, after: 0.8, preB: 1, ind: 0 },
      opt: { pt: 10, ind: 6, after: 0.3 },
      ans: { pt: 10, b: 1, color: [31, 122, 58], ind: 6, after: 0.4, preB: 1 },
      exp: { pt: 10, ind: 6, after: 0.6, preB: 1 },
      whead: { pt: 9, b: 1, color: [156, 43, 43], ind: 6, after: 0.3 },
      wrong: { pt: 9, ind: 11, after: 0.3 }
    };
    let y = MT;
    const newPage = () => { pdf.addPage(); y = MT; };
    // draw=false 이면 높이만 잰다
    function block(b, draw) {
      if (b.t === 'grid') {
        const cw = W / 10, rh = 5.6, rows = Math.ceil(b.cells.length / 10);
        const h = 2 + rows * rh * 2 + 2;
        if (!draw) return h;
        let yy = y + 2;
        pdf.setDrawColor(136, 150, 179); pdf.setLineWidth(0.2);
        for (let r = 0; r < rows; r++) {
          const row = b.cells.slice(r * 10, r * 10 + 10);
          row.forEach((c, i) => {
            const x = ML + i * cw;
            pdf.setFillColor(232, 236, 245); pdf.rect(x, yy, cw, rh, 'FD');
            pdf.rect(x, yy + rh, cw, rh, 'S');
            pdf.setFont('NS', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(70, 70, 70);
            pdf.text(String(c[0]), x + cw / 2, yy + rh * 0.68, { align: 'center' });
            pdf.setFont('NS', 'bold'); pdf.setFontSize(11); pdf.setTextColor(0, 0, 0);
            pdf.text(c[1], x + cw / 2, yy + rh * 1.72, { align: 'center' });
          });
          yy += rh * 2;
        }
        return h;
      }
      const s = S[b.t];
      const text = b.t === 'sec' ? `[${b.text}]` : b.text;
      pdf.setFontSize(s.pt);
      const lh = LH(s.pt);
      let preW = 0;
      if (b.pre) { pdf.setFont('NS', s.preB || s.b ? 'bold' : 'normal'); preW = pdf.getTextWidth(b.pre); }
      pdf.setFont('NS', s.b ? 'bold' : 'normal');
      const ind = s.ind || 0;
      const lines = pdf.splitTextToSize(text, W - ind - preW);
      const h = (s.before || 0) + lines.length * lh + (s.after || 0) + (s.line ? 1.2 : 0);
      if (!draw) return h;
      let yy = y + (s.before || 0);
      pdf.setTextColor.apply(pdf, s.color || [0, 0, 0]);
      if (b.pre) {
        pdf.setFont('NS', s.preB || s.b ? 'bold' : 'normal');
        pdf.text(b.pre, ML + ind, yy + lh * 0.75);
        pdf.setFont('NS', s.b ? 'bold' : 'normal');
      }
      lines.forEach((ln, i) => {
        const yl = yy + lh * (i + 0.75);
        if (s.center) pdf.text(ln, PW / 2, yl, { align: 'center' });
        else pdf.text(ln, ML + ind + preW, yl);
      });
      if (s.line) {
        const yl = yy + lines.length * lh + 0.6;
        pdf.setDrawColor(136, 150, 179); pdf.setLineWidth(0.3); pdf.line(ML, yl, PW - MR, yl);
      }
      return h;
    }
    const place = b => {
      const h = block(b, false);
      if (y + h > PH - MB && y > MT) newPage();
      block(b, true); y += h;
    };
    doc.blocks.forEach(b => {
      if (b.t === 'page') { newPage(); return; }
      if (b.t === 'group') {
        const h = b.items.reduce((s, x) => s + block(x, false), 0);
        if (y + h > PH - MB && y > MT && h < PH - MT - MB) newPage();
        b.items.forEach(place);
        return;
      }
      place(b);
    });
    const n = pdf.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      pdf.setPage(i);
      pdf.setFont('NS', 'normal'); pdf.setFontSize(8); pdf.setTextColor(120, 120, 120);
      pdf.text(`${title} · ${doc.code} · ${i} / ${n}쪽`, PW / 2, PH - 10, { align: 'center' });
    }
    pdf.setProperties({ title: `${title} ${doc.code}`, creator: SITE });
    return new Uint8Array(pdf.output('arraybuffer'));
  }

  // ---------- 7) 브라우저: 필요한 도구 읽기 + 내려받기 ----------
  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok;
      s.onerror = () => { delete loaded[src]; fail(new Error(src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  const TYPES = {
    md: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
    pdf: { ext: 'pdf', mime: 'application/pdf' },
    docx: { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    hwpx: { ext: 'hwpx', mime: 'application/hwp+zip' }
  };
  async function build(fmt, items, ids, kind, opt) {
    const doc = toBlocks(items, ids, kind, opt);
    const title = `우주과학 ${KIND_NAME[kind]}`;
    let data;
    if (fmt === 'md') data = '﻿' + toMarkdown(doc);
    else if (fmt === 'docx') data = toDocx(doc, title);
    else if (fmt === 'hwpx') {
      if (!root.HWPX_HEADER) await loadScript('js/hwpx-header.js');
      data = toHwpx(doc, root.HWPX_HEADER, title);
    } else {
      if (!root.jspdf) await loadScript('vendor/jspdf/jspdf.umd.min.js');
      if (!root.FONT_NanumSquareR) await loadScript('vendor/fonts/nanumsquare-r.js');
      if (!root.FONT_NanumSquareB) await loadScript('vendor/fonts/nanumsquare-b.js');
      data = toPdf(doc, root.jspdf.jsPDF, { r: root.FONT_NanumSquareR, b: root.FONT_NanumSquareB }, title);
    }
    return { data, code: doc.code, name: `우주과학_${KIND_NAME[kind]}_${doc.code}.${TYPES[fmt].ext}` };
  }
  async function download(fmt, items, ids, kind, opt) {
    const f = await build(fmt, items, ids, kind, opt);
    const url = URL.createObjectURL(new Blob([f.data], { type: TYPES[fmt].mime }));
    const a = document.createElement('a');
    a.href = url; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return f.name;
  }

  root.ExamExport = { codeOf, toBlocks, toMarkdown, toDocx, toHwpx, toPdf, zip, build, download, MARK };
})(typeof window !== 'undefined' ? window : globalThis);
