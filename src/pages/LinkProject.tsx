/* 프로젝트 연결 (Link a project), a dialog over 프로젝트 (docs/SPEC.md, "프로젝트 연결"). Dialog states: `part` (the
   repository has several web parts: one is chosen), `not-repo` (the folder is not in a git repository), `linked`
   (the folder is already linked), `linking` (연결 is running). */
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { Modal } from '../components/modal/Modal';
import { Radio } from '../components/radio/Radio';
import { TextField } from '../components/text-field/TextField';
import { go, to, type Place } from '../lib/program/nav';
import { openProject, projects } from '../lib/program/sample';

export default function LinkProject({ place }: { place: Place }) {
  const st = place.dstate;
  const back = { screen: place.screen, state: place.state };
  /* the folder typed in the picture is the exhibition site's repository, linked as 전시 안내 사이트 (no design system yet) */
  const linked = projects.find((p) => p.noDesignSystem)!;
  return (
    <Modal
      open
      size="m"
      onClose={() => go(back, 'close')}
      header="프로젝트 연결"
      data-figma="dialog:link-project"
      footer={
        <>
          <Button variant="secondary" data-figma="button:cancel" {...to(back, 'close')}>
            취소
          </Button>
          <ButtonLoading
            variant="primary"
            state={st === 'linking' ? 'loading' : 'default'}
            /* the folder is not a repository, or is linked already: nothing to link until it is changed */
            disabled={st === 'not-repo' || st === 'linked'}
            busyLabel="연결하는 중"
            data-figma="button:link"
            {...to(
              st
                ? { screen: 'overview', project: linked.id }
                : { ...back, dialog: 'link-project', dstate: 'part' },
              'replace',
            )}
          >
            연결
          </ButtonLoading>
        </>
      }
    >
      <TextField
        label="폴더"
        defaultValue={
          st === 'not-repo'
            ? '/work/notes'
            : st === 'linked'
              ? '/work/office-site/web'
              : linked.root.replace(/\/web$/, '')
        }
        state={st === 'not-repo' ? 'error' : 'default'}
        helperText={
          st === 'not-repo'
            ? '이 폴더는 git 저장소 안에 있지 않습니다'
            : '저장소의 맨 위 폴더나, 그 안의 웹 부분 폴더(web/ 같은)'
        }
        data-figma="field:folder"
      />
      <Button variant="secondary" size="s" data-figma="button:choose-folder">
        폴더 고르기
      </Button>
      {st === 'part' && (
        <fieldset data-figma="field:part">
          <legend>이 저장소에는 웹 부분이 둘 있습니다. 하나를 고르세요</legend>
          <Radio name="part" defaultChecked>
            <code>web/</code> 손님이 보는 사이트
          </Radio>
          <Radio name="part">
            <code>admin/</code> 관리 화면
          </Radio>
        </fieldset>
      )}
      {st === 'linked' && (
        <Banner
          type="info"
          action="열기"
          onAction={() => go({ screen: 'overview', project: openProject.id }, 'replace')}
          data-figma="banner:already-linked"
        >
          이미 연결한 프로젝트입니다: {openProject.name}
        </Banner>
      )}
    </Modal>
  );
}
