"""문제 변환하기: CSV(엑셀) → JS (사이트가 읽는 파일)

  data/questions.csv  →  data/questions.js   행성을 누르면 뜨는 짧은 퀴즈 (4지선다)
  data/exam.csv       →  data/exam.js        시험지 (100문제 · 5지선다)

사람은 엑셀로 CSV 를 고치고, 사이트는 JS 를 읽는다.
(HTML을 더블클릭해서 열면 브라우저가 CSV 파일 읽기를 막기 때문)

시험지 문제는 변환할 때 자동으로 검사한다.
  - 정확히 100문제
  - 정답 번호 1~5가 각각 20개씩
  - 같은 정답 번호가 4번 이상 연달아 나오지 않음
  - 문제·보기 5개·정답·해설에 빈 칸이 없음
  - 같은 문제 문장, 한 문제 안의 같은 보기가 없음 (퀴즈 문제와 같은 문장도 확인)
검사에 걸리면 무엇이 문제인지 알려 주고, 배포(GitHub Actions)도 멈춘다.

쓰는 법: 과학 폴더의 "문제 변환하기.bat" 을 더블클릭
         또는  python tools/csv2js.py
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'

EXAM_TOTAL = 100
EXAM_CHOICES = 5
MAX_RUN = 3          # 같은 정답 번호는 3번까지만 연달아


def read_csv(path: Path, cols: int):
    # utf-8-sig: 엑셀 "CSV UTF-8" 저장 시 붙는 BOM 제거
    with path.open(encoding='utf-8-sig', newline='') as f:
        rows = [r for r in csv.reader(f) if any(c.strip() for c in r)]
    header, body = rows[0], rows[1:]
    return header, [[c.strip() for c in (r + [''] * cols)[:cols]] for r in body]


def write_js(path: Path, const: str, src: str, header, body):
    js = ('// 자동으로 만들어진 파일입니다. 직접 고치지 마세요.\n'
          f'// 문제는 data/{src} 를 고친 뒤 "문제 변환하기.bat" 을 더블클릭하세요.\n'
          f'// 열: {", ".join(header)}\n'
          f'const {const} = [\n'
          + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in body)
          + '\n];\n')
    path.write_text(js, encoding='utf-8', newline='\n')


def convert_quiz():
    """행성 퀴즈: 분야, 행성, 문제, 보기A~D, 정답(A~D), 해설, 오답풀이A~D"""
    src = DATA / 'questions.csv'
    if not src.exists():
        print(f'[실패] {src} 파일이 없습니다.')
        return None, False
    header, body = read_csv(src, 13)
    bad = [n + 2 for n, r in enumerate(body)
           if not r[0] or not r[2] or r[7].upper() not in ('A', 'B', 'C', 'D')]
    write_js(DATA / 'questions.js', 'QUESTION_ROWS', 'questions.csv', header, body)
    print(f'[완료] 퀴즈 문제 {len(body)}개 → data/questions.js')
    if bad:
        print(f'[확인 필요] questions.csv {", ".join(map(str, bad))}번째 줄: 분야·문제·정답(A~D) 중 빈 칸이 있어 사이트에서 빠집니다.')
    return body, True


def check_exam(body, quiz_body):
    """시험지 문제 검사. 문제가 있으면 설명 문장 목록을 돌려준다."""
    problems = []
    line = lambda n: f'{n + 2}번째 줄({n + 1}번 문제)'

    if len(body) != EXAM_TOTAL:
        problems.append(f'문제 수가 {len(body)}개예요. 정확히 {EXAM_TOTAL}개여야 해요.')

    answers = []
    for n, r in enumerate(body):
        cat, q, opts, ans, expl = r[0], r[1], r[2:7], r[7], r[8]
        empty = [name for name, v in (('분야', cat), ('문제', q), ('해설', expl)) if not v]
        empty += [f'보기{k + 1}' for k, v in enumerate(opts) if not v]
        if empty:
            problems.append(f'{line(n)}: 빈 칸 — {", ".join(empty)}')
        if ans not in ('1', '2', '3', '4', '5'):
            problems.append(f'{line(n)}: 정답 칸은 1~5 중 하나여야 해요. (지금: "{ans}")')
            answers.append(None)
        else:
            answers.append(int(ans))
        same = [o for o, c in Counter(o for o in opts if o).items() if c > 1]
        if same:
            problems.append(f'{line(n)}: 같은 보기가 두 번 있어요 — {", ".join(same)}')

    # 정답 번호 비율: 1~5가 똑같이
    want = EXAM_TOTAL // EXAM_CHOICES
    cnt = Counter(a for a in answers if a)
    off = [f'{k}번 {cnt[k]}개' for k in range(1, 6) if cnt[k] != want]
    if off:
        problems.append(f'정답 번호는 1~5번이 각각 {want}개씩이어야 해요. 지금: '
                        + ', '.join(f'{k}번 {cnt[k]}개' for k in range(1, 6)))

    # 같은 번호가 너무 많이 연달아
    run = 1
    for n in range(1, len(answers)):
        run = run + 1 if answers[n] and answers[n] == answers[n - 1] else 1
        if run == MAX_RUN + 1:
            problems.append(f'{n - MAX_RUN + 1}~{n + 1}번 문제의 정답이 모두 {answers[n]}번이에요. '
                            f'같은 번호는 {MAX_RUN}번까지만 연달아 나오게 보기 순서를 바꿔 주세요.')

    # 같은 문제 문장
    seen = {}
    for n, r in enumerate(body):
        if r[1] in seen:
            problems.append(f'{seen[r[1]] + 1}번과 {n + 1}번 문제의 문장이 같아요.')
        seen.setdefault(r[1], n)
    quiz_qs = {r[2] for r in (quiz_body or [])}
    for n, r in enumerate(body):
        if r[1] in quiz_qs:
            problems.append(f'{n + 1}번 문제가 행성 퀴즈(questions.csv)의 문제와 문장이 같아요. 다른 각도로 바꿔 주세요.')
    return problems, cnt


def font_missing(texts):
    """PDF 글꼴(나눔스퀘어)에 없는 글자를 찾는다. 없는 글자는 PDF에서 빈칸으로 나온다."""
    import base64, re, struct
    src = ROOT / 'vendor' / 'fonts' / 'nanumsquare-r.js'
    if not src.exists():
        return []
    m = re.search(r"'([A-Za-z0-9+/=]+)'", src.read_text(encoding='utf-8'))
    if not m:
        return []
    f = base64.b64decode(m.group(1))
    u16 = lambda o: struct.unpack('>H', f[o:o + 2])[0]
    u32 = lambda o: struct.unpack('>I', f[o:o + 4])[0]
    cmap = next(u32(12 + i * 16 + 8) for i in range(u16(4)) if f[12 + i * 16:16 + i * 16] == b'cmap')
    have = set()
    for i in range(u16(cmap + 2)):
        sub = cmap + u32(cmap + 4 + i * 8 + 4)
        if u16(sub) == 4:
            seg = u16(sub + 6) // 2
            for s in range(seg):
                have.update(range(u16(sub + 14 + seg * 2 + 2 + s * 2), u16(sub + 14 + s * 2) + 1))
        elif u16(sub) == 12:
            for g in range(u32(sub + 12)):
                o = sub + 16 + g * 12
                have.update(range(u32(o), u32(o + 4) + 1))
    return sorted({ch for t in texts for ch in t if ord(ch) >= 32 and ord(ch) not in have})


def convert_exam(quiz_body):
    """시험지: 분야, 문제, 보기1~5, 정답(1~5), 해설, 오답풀이1~5"""
    src = DATA / 'exam.csv'
    if not src.exists():
        print(f'[실패] {src} 파일이 없습니다.')
        return False
    header, body = read_csv(src, 14)
    write_js(DATA / 'exam.js', 'EXAM_ROWS', 'exam.csv', header, body)
    problems, cnt = check_exam(body, quiz_body)
    print(f'[완료] 시험 문제 {len(body)}개 → data/exam.js  '
          f'(정답 번호: ' + ' · '.join(f'{k}번 {cnt[k]}개' for k in range(1, 6)) + ')')
    if problems:
        print('[검사 통과 못 함] 아래를 고쳐 주세요:')
        for p in problems:
            print('  - ' + p)
        return False
    print('[검사 통과] 100문제 · 정답 번호 20개씩 · 빈 칸 없음 · 중복 없음')
    missing = font_missing(c for r in body for c in r)
    if missing:
        print(f'[확인 필요] PDF 글꼴에 없는 글자가 있어요: {" ".join(missing)} — PDF 시험지에서는 빈칸으로 보일 수 있어요. 다른 글자로 바꿔 주세요.')
    return True


def main() -> int:
    quiz_body, ok1 = convert_quiz()
    ok2 = convert_exam(quiz_body)
    return 0 if ok1 and ok2 else 1


if __name__ == '__main__':
    sys.exit(main())
