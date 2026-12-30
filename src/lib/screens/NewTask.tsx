/* 새 할 일: a form on a page of its own. On a phone its buttons are the one bar at the foot. */
import { BackNavigation } from '../../components/back-navigation/BackNavigation';
import { Button } from '../../components/button/Button';
import { DateField } from '../../components/date-field/DateField';
import { FormRow, FormSection, FormSections } from '../../components/form-sections/FormSections';
import { PageHeader } from '../../components/page-header/PageHeader';
import { Select } from '../../components/select/Select';
import { SplitPane, SplitView } from '../../components/split-view/SplitView';
import { TextArea } from '../../components/text-area/TextArea';
import { TextField } from '../../components/text-field/TextField';
import { buildings, kinds, people, today } from './content';
import { Shell, type Ground } from './Shell';

export function NewTask({ ground, onBack }: { ground?: Ground; onBack?: () => void }) {
  return (
    <Shell at="tasks" ground={ground} opened>
      <SplitView
        bar="page"
        panes="one"
        leading={<BackNavigation type="close" aria-label="할 일로 돌아가기" onClick={onBack} />}
        heading="할 일"
        headingLevel={1}
        scale="large"
        ground={ground}
        start={
          <SplitPane side="start" aria-label="새 할 일">
            <PageHeader size="s" scale="large">
              새 할 일
            </PageHeader>
            <FormSections
              onSubmit={(e) => {
                e.preventDefault();
                onBack?.();
              }}
              actions={
                <>
                  <Button variant="secondary" onClick={onBack}>
                    취소
                  </Button>
                  <Button type="submit">만들기</Button>
                </>
              }
            >
              <FormSection heading="기본" headingLevel={3}>
                <TextField label="이름" required />
                <FormRow>
                  <Select label="건물" options={buildings.map((b) => b.name)} />
                  <Select label="종류" options={kinds} />
                </FormRow>
              </FormSection>
              <FormSection heading="일정과 사람" headingLevel={3}>
                <FormRow>
                  <DateField label="시작" defaultValue={today} />
                  <DateField label="마감" />
                </FormRow>
                <FormRow>
                  <Select label="담당" options={people} />
                  <Select label="검토" options={people} />
                </FormRow>
              </FormSection>
              <FormSection heading="설명" headingLevel={3}>
                <TextArea aria-label="설명" rows={5} />
              </FormSection>
            </FormSections>
          </SplitPane>
        }
      />
    </Shell>
  );
}
