/** DS1 PricePin — Figma Map Pin(전시·목록용 React 부품). 지도 마커용 DOM 요소는 pricePinDom.ts createPricePinElement(같은 모양). */
import type { PricePinProps } from './pricePinDom';
import './tokens.css';
import './PricePin.css';

export default function PricePin({ label, selected = false }: PricePinProps) {
  return (
    <div className={`pb-pin${selected ? ' pb-pin--on' : ''}`} data-pb="price-pin" aria-hidden="true">
      <span className="pb-pin__label">{label}</span>
      <span className="pb-pin__dot" />
    </div>
  );
}
