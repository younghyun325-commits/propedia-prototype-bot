import { useNavigate } from 'react-router-dom';
import { getScreen, type ScreenId } from '../screens';
import { useAnalysisStore } from '../store/analysis';

/**
 * P12 A-3 "매물 조건에서 바꾸기": 돌아올 화면을 store nav.returnTo에 두고 S01(매물 조건)로 간다.
 * S01 위 "돌아가기" 버튼이 이 화면으로 되돌린다. 매물 유형·활용 방식은 S01에서만 바꾼다.
 */
export default function ChangeConditionsLink({
  from,
  label = '매물 조건에서 바꾸기',
  testId = 'change-conditions',
}: {
  from: ScreenId;
  label?: string;
  testId?: string;
}) {
  const setReturnTo = useAnalysisStore((s) => s.setReturnTo);
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        setReturnTo(from);
        navigate(getScreen('S01').path);
      }}
      className="text-sm font-medium text-primary-ink underline"
      data-testid={testId}
    >
      {label}
    </button>
  );
}
