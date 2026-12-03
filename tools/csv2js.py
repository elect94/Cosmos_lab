"""문제 변환하기: data/questions.csv  →  data/questions.js

사람은 엑셀로 questions.csv 를 고치고, 사이트는 questions.js 를 읽는다.
(HTML을 더블클릭해서 열면 브라우저가 CSV 파일 읽기를 막기 때문)

쓰는 법: 과학 폴더의 "문제 변환하기.bat" 을 더블클릭
         또는  python tools/csv2js.py
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'data' / 'questions.csv'
OUT = ROOT / 'data' / 'questions.js'
COLS = 13  # 분야, 행성, 문제, 보기A~D, 정답, 해설, 오답풀이A~D


def main() -> int:
    if not SRC.exists():
        print(f'[실패] {SRC} 파일이 없습니다.')
        return 1
    # utf-8-sig: 엑셀 "CSV UTF-8" 저장 시 붙는 BOM 제거
    with SRC.open(encoding='utf-8-sig', newline='') as f:
        rows = [r for r in csv.reader(f) if any(c.strip() for c in r)]
    header, body = rows[0], rows[1:]
    body = [(r + [''] * COLS)[:COLS] for r in body]

    bad = [n + 2 for n, r in enumerate(body)
           if not r[0].strip() or not r[2].strip() or r[7].strip().upper() not in ('A', 'B', 'C', 'D')]

    js = ('// 자동으로 만들어진 파일입니다. 직접 고치지 마세요.\n'
          '// 문제는 data/questions.csv 를 고친 뒤 "문제 변환하기.bat" 을 더블클릭하세요.\n'
          f'// 열: {", ".join(header)}\n'
          'const QUESTION_ROWS = [\n'
          + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in body)
          + '\n];\n')
    OUT.write_text(js, encoding='utf-8', newline='\n')

    print(f'[완료] 문제 {len(body)}개를 data/questions.js 로 변환했습니다.')
    if bad:
        print(f'[확인 필요] CSV {", ".join(map(str, bad))}번째 줄: 분야·문제·정답(A~D) 중 빈 칸이 있어 사이트에서 빠집니다.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
