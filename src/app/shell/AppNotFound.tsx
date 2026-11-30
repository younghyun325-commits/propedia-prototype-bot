/** A01 E-7 없는 주소: 새 셸 안 "찾을 수 없어요" + 처음으로 */
import Placeholder from './Placeholder';
import { NOT_FOUND_BODY, PAGE_TITLES } from '../copy';

export default function AppNotFound() {
  return <Placeholder title={PAGE_TITLES.notFound} line={NOT_FOUND_BODY} />;
}
