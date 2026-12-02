/**
 * DS1-2 `/dev/ui` 새 디자인 부품 전시(개발 서버에서만 — router devRoutes, check:dist가 운영 빌드에서 막음).
 * 부품마다 모든 상태(기본·선택·비활성·열림·닫힘)를 한 화면에. 상자마다 data-ui="v2"(토큰 범위) + data-copy-ignore(부품 전시는 글 양 검사 대상이 아님).
 * 화면 검사: `npm run dev` 뒤 `REVIEW_ONLY=ds1-ui npm run review:screens -- --dev-url http://localhost:5183`(1440·402).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import BottomSheet from '../../ui/BottomSheet';
import Button from '../../ui/Button';
import Chip from '../../ui/Chip';
import ComplexCard from '../../ui/ComplexCard';
import GlassCard from '../../ui/GlassCard';
import Logo from '../../ui/Logo';
import MobileTabBar from '../../ui/MobileTabBar';
import MoreRow from '../../ui/MoreRow';
import PricePin from '../../ui/PricePin';
import { createPricePinElement } from '../../ui/pricePinDom';
import Segmented from '../../ui/Segmented';
import StatusBadge from '../../ui/StatusBadge';
import TopNav from '../../ui/TopNav';
import type { SheetSnap } from '../../ui/sheetRules';
import { CopyPassSample, CopyViolationSample } from '../../copy/CopySamples';

/** check:dist가 운영 빌드에서 찾는 표식 */
const UI_GALLERY_MARKER = 'propedia-dev-ui-gallery';

function Box({ title, children, dark = false }: { title: string; children: ReactNode; dark?: boolean }) {
  return (
    <section className="mb-6" data-testid={`ui-box-${title}`}>
      <h2 className="mb-2 text-sm font-bold text-gray-700">{title}</h2>
      <div data-ui="v2" data-copy-ignore="" className="flex flex-wrap items-start gap-3 rounded-2xl p-4" style={{ background: dark ? '#3b3cd6' : '#f7f7f9' }}>
        {children}
      </div>
    </section>
  );
}

function DomPin() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const el = createPricePinElement({ label: '21억', selected: false });
    host.append(el);
    return () => el.remove();
  }, []);
  return <div ref={ref} data-testid="ui-dom-pin" />;
}

export default function UiGalleryPage() {
  const [chip, setChip] = useState(true);
  const [seg, setSeg] = useState<'map' | 'list' | 'both'>('map');
  const [snap, setSnap] = useState<SheetSnap>('half');
  return (
    <main className="mx-auto max-w-5xl p-4" data-testid="ui-gallery" data-marker={UI_GALLERY_MARKER}>
      <h1 className="mb-1 text-xl font-bold">새 디자인 부품(개발 전용)</h1>
      <p className="mb-4 text-sm text-gray-600">DS1 부품 12개 · 화면은 아직 쓰지 않음(ui.v2 스위치 꺼짐). 상태별로 나열.</p>

      <Box title="Logo">
        <Logo variant="icon" height={48} />
        <Logo variant="wordmark" height={28} />
      </Box>
      <Box title="Logo white" dark>
        <Logo variant="white" height={28} />
      </Box>

      <Box title="Button">
        <Button>다음</Button>
        <Button variant="glass">잘 모르겠어요</Button>
        <Button size="sm">담기</Button>
        <Button variant="glass" size="sm">
          접기
        </Button>
        <Button disabled>다음</Button>
        <div style={{ width: '100%', maxWidth: 360 }}>
          <Button full>시작하기</Button>
        </div>
      </Box>

      <Box title="GlassCard">
        <GlassCard>카드 28</GlassCard>
        <GlassCard radius="small" pad="sm">
          작은 카드 20
        </GlassCard>
      </Box>

      <Box title="Chip">
        <Chip selected={chip} onToggle={setChip}>
          1억~2억
        </Chip>
        <Chip>2억~3억</Chip>
        <Chip disabled>3억~4억</Chip>
      </Box>

      <Box title="StatusBadge">
        <StatusBadge kind="ok" withMark>
          예산 안
        </StatusBadge>
        <StatusBadge kind="unknown" withMark>
          확인 불가
        </StatusBadge>
        <StatusBadge kind="no" withMark>
          예산 밖
        </StatusBadge>
        <StatusBadge kind="ok">기호 없음</StatusBadge>
      </Box>

      <Box title="MoreRow">
        <div style={{ width: '100%', maxWidth: 420 }}>
          <MoreRow status="ok" title="예산 안에 들어와요" bullets={['최근 팔린 가격 23억~27억', '예산 위쪽까지 여유 있음']} />
          <MoreRow status="unknown" title="역까지 거리 확인 불가" bullets={['역 위치 자료가 없어요']} defaultOpen />
          <MoreRow status="no" title="예산보다 높아요" bullets={['최근 팔린 가격 31억~35억']} defaultOpen />
        </div>
      </Box>

      <Box title="Segmented">
        <Segmented
          label="보기"
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'map', label: '지도' },
            { value: 'list', label: '목록' },
            { value: 'both', label: '함께' },
          ]}
        />
      </Box>

      <Box title="ComplexCard">
        <div style={{ width: '100%', maxWidth: 380 }} className="flex flex-col gap-3">
          <ComplexCard price="매매 23억~27억" name="개포래미안포레스트" match={{ kind: 'ok', label: '예산 안' }} tags={['역까지 직선 400m', '30평대']} />
          <ComplexCard price={null} name="가격 자료 없는 단지" match={{ kind: 'unknown', label: '확인 불가' }} tags={['20평대']} />
          <ComplexCard price="매매 31억~35억" name="예산 밖 예시 단지" match={{ kind: 'no', label: '예산 밖' }} action={<Button size="sm">+ 담기</Button>} />
        </div>
      </Box>

      <Box title="PricePin">
        <PricePin label="17억" />
        <PricePin label="17억" selected />
        <DomPin />
      </Box>

      <Box title="BottomSheet">
        <div style={{ position: 'relative', width: '100%', maxWidth: 380, height: 420, overflow: 'hidden', borderRadius: 24, background: '#e9ecef' }}>
          <BottomSheet title="조건에 맞는 단지" snap={snap} onSnapChange={setSnap}>
            <p style={{ margin: 0 }}>지금 자리: {snap === 'full' ? '전체' : '반'}</p>
          </BottomSheet>
        </div>
      </Box>

      <Box title="TopNav">
        <div style={{ width: '100%' }}>
          <p className="text-sm text-gray-600">1024px 이상에서만 보여요.</p>
          <TopNav active="find" />
        </div>
      </Box>

      {/* DS2-2 글 검사 예시: 통과 예시는 검사 대상(data-ui="v2"), 위반 예시는 data-copy-ignore로 제외 */}
      <section className="mb-6" data-testid="ui-box-CopySample">
        <h2 className="mb-2 text-sm font-bold text-gray-700">CopySample(copy:plain·copy:budget 대상)</h2>
        <CopyPassSample />
      </section>
      <section className="mb-6" data-testid="ui-box-CopyViolation">
        <h2 className="mb-2 text-sm font-bold text-gray-700">한도 위반 예시(검사 제외)</h2>
        <CopyViolationSample />
      </section>

      <Box title="MobileTabBar">
        <div style={{ width: '100%', maxWidth: 402 }}>
          <p className="text-sm text-gray-600">1024px 미만에서만 보여요.</p>
          <MobileTabBar active="find" />
        </div>
      </Box>
    </main>
  );
}
