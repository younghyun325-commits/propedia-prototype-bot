/**
 * DS1 PricePin DOM 요소 — MapLibre 마커에 꽂을 요소를 만든다(부르는 쪽이 new Marker({ element })에 넣는다). 지도 라이브러리를 import하지 않는다.
 * 바깥 [data-ui="v2"] 안에 있어야 스타일이 붙는다(지도 컨테이너에 data-ui를 단다).
 */
import './tokens.css';
import './PricePin.css';

export interface PricePinProps {
  label: string;
  selected?: boolean;
}

export function createPricePinElement({ label, selected = false }: PricePinProps, doc: Document = document): HTMLElement {
  const el = doc.createElement('div');
  el.className = `pb-pin${selected ? ' pb-pin--on' : ''}`;
  el.setAttribute('data-pb', 'price-pin');
  el.setAttribute('aria-hidden', 'true');
  const tag = doc.createElement('span');
  tag.className = 'pb-pin__label';
  tag.textContent = label;
  const dot = doc.createElement('span');
  dot.className = 'pb-pin__dot';
  el.append(tag, dot);
  return el;
}
