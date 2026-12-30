/* words.ts: what the program's refusals say on the screens, in Korean (docs/SPEC.md, "Screens"). The server's own
   sentences are for agents, in English; the screens say the same from the code, the reason and the list. */
import type {
  ApiErrorBody,
  ErrorCode,
  InvalidReason,
  Note,
  PageReason,
} from '../../../contracts/operations';

const invalid: Record<InvalidReason, string> = {
  name: '이름은 --로 시작하고 영문, 숫자, -만 씁니다.',
  empty: '값이 비어 있습니다.',
  comment: '값에 주석이나 줄바꿈을 넣을 수 없습니다.',
  not_one_value: '값 하나로 읽을 수 없습니다. 괄호, 따옴표, 세미콜론을 확인하세요.',
  not_a_colour: '색이 아닙니다. #d0664a처럼 쓰세요.',
  a_colour: '색은 이 묶음의 값이 될 수 없습니다.',
  no_unit: '단위가 없습니다. 16px처럼 쓰세요.',
  not_a_size: '크기가 아닙니다. 16px처럼 쓰세요.',
  refers_to_itself: '돌고 돌아 자기 자신을 가리키게 됩니다.',
  other_group:
    '이름이나 꼴이 다른 묶음의 값입니다. 이름에 묶음의 말(color, type, space, radius, line)을 넣으세요.',
  twice: '같은 값을 두 번 바꿀 수 없습니다.',
};

const byHand: Record<PageReason, string> = {
  no_page: '프로젝트 맨 위 폴더에 index.html이 없습니다.',
  no_tag: 'index.html에서 <html> 줄을 찾지 못했습니다.',
  several_tags: 'index.html에 <html> 줄이 여러 개 있습니다.',
  templated: 'index.html의 첫머리를 다른 프로그램이 채워 넣습니다.',
  other_value: 'index.html의 <html> 줄에 이 프로그램이 모르는 모습이 이미 적혀 있습니다.',
};

const said: Record<Exclude<ErrorCode, 'invalid_value' | 'page_by_hand'>, string> = {
  look_not_found: '그런 모습이 없습니다.',
  project_not_found: '연결된 프로젝트가 아닙니다.',
  root_missing: '프로젝트 폴더를 찾을 수 없습니다.',
  not_a_repository: '이 폴더가 없거나, git 저장소 안에 있지 않습니다. 폴더의 전체 경로를 넣으세요.',
  git_missing: '이 PC에 git이 없습니다. git을 설치하고 프로그램을 다시 열어 주세요.',
  part_required: '이 저장소에는 웹 부분이 여러 개 있습니다.',
  already_linked: '이미 연결한 프로젝트입니다',
  no_layout: '이 프로젝트에는 아직 바꿀 디자인 시스템이 없습니다.',
  page_needs_values: '새 값 파일을 연결할 위치를 찾지 못했습니다. 파일을 바꾸지 않았습니다.',
  page_excluded: '새 값을 불러오려면 아래 페이지도 함께 바꿔야 합니다. 목록에서 다시 선택하세요.',
  file_required: '값 파일이 여러 개입니다. 어느 파일에 넣을지 고르세요.',
  unreadable_file: '파일을 읽을 수 없습니다.',
  value_not_found: '그런 이름의 값이 없습니다.',
  part_not_found: '그런 부품이 없습니다.',
  preset_not_found: '그런 프리셋이 없습니다.',
  value_exists: '이미 있는 이름입니다.',
  part_exists: '이 프로젝트에 이미 있는 부품입니다.',
  in_use: '쓰는 곳이 있어 지우지 않았습니다.',
  has_design_system: '이 프로젝트에는 이미 디자인 시스템이 있습니다.',
  older_version:
    '프로젝트가 가져간 프리셋이 이전 버전이라 이 부품과 맞지 않습니다. 새 버전을 먼저 받으세요.',
  preset_unreadable:
    '프로그램에 들어 있는 프리셋의 이전 버전을 읽을 수 없어, 새 버전이 있는지 알 수 없습니다. 프로그램을 다시 설치해 주세요.',
  preset_version_unknown: '프로젝트가 가져온 버전이 이 프로그램의 프리셋 기록에 없습니다.',
  not_from_preset: '프리셋에서 가져온 것이 없는 프로젝트입니다.',
  preview_required: '먼저 미리보기를 만들어야 합니다.',
  preview_unknown: '미리보기가 지났습니다.',
  preview_stale: '그사이 파일이나 브랜치가 바뀌었습니다.',
  outside_project: '프로젝트 폴더 밖이거나 디자인 시스템의 자리가 아니라서 저장하지 않았습니다.',
  write_failed: '파일을 저장하지 못했습니다. 다른 프로그램이 파일을 잡고 있는지 확인하세요.',
  invalid_input: '입력을 읽을 수 없습니다.',
  failed: '프로그램에서 오류가 났습니다.',
  unreachable: '프로그램의 서버에 연결할 수 없습니다. 프로그램을 다시 열어 주세요.',
};

/** What a refusal says on the screen. */
export const wordsOf = ({ code, reason }: Pick<ApiErrorBody, 'code' | 'reason'>): string =>
  code === 'invalid_value'
    ? (invalid[reason as InvalidReason] ?? '쓸 수 없는 값입니다.')
    : code === 'page_by_hand'
      ? byHand[reason as PageReason]
      : (said[code] ?? said.failed);

const notes: Record<Note['code'], string> = {
  css_only: 'tokens.ts에는 자리가 없어 CSS에만 저장합니다',
  not_in_git: 'git이 기억하지 않는 파일이라 지우면 되돌릴 수 없습니다',
  kept: '이름은 같고 내용이 달라 프로젝트의 것을 그대로 둡니다',
  comes_with: '이 부품에 필요해 함께 들어옵니다',
  needed_files: '새 버전에 필요한 파일도 함께 가져옵니다. 괄호 안은 이 파일을 쓰는 곳입니다',
  link_fonts: '페이지가 이 글꼴 파일을 아직 불러오지 않습니다. HTML에 넣으세요',
  not_brought: '조건(화면 폭 같은)에 따라 달라지는 부분은 가져오지 않는 값',
  placeholders_go:
    '임시 값이 사라집니다. 그 값을 쓰던 곳은 같은 이름의 값을 더할 때까지 값 없이 보입니다',
  design_doc: '문서에 아직 디자인 시스템이 없다고 적혀 있습니다. 그 줄을 고치세요',
  removed: '프로젝트가 지운 것이라 다시 넣지 않습니다',
  dropped: '프리셋의 새 버전에는 없지만 프로젝트가 쓰거나 고쳐서 그대로 둡니다',
  restored_values: '프리셋 값 파일에서 지워졌다가 다시 들어오는 값',
  new_parts: '저절로 들어오지 않습니다. 새 버전을 받은 뒤 부품 화면에서 카드를 골라 추가하세요',
  fonts_twice: '같은 글꼴을 두 번 불러오게 됩니다. 아래에서 한 줄만 남기고 지우세요',
  values_not_loaded:
    '이 파일은 새 값을 불러오는 쪽이 없어 값 없이 보입니다. 프로젝트 첫 파일에서 값 파일을 불러오세요',
};
/** What a note of a preview says on the screen. */
export const noteWords = ({ code, list, message }: Note): string =>
  code in notes ? [notes[code], list.join(', ')].filter(Boolean).join(': ') : message;
