/**
 * Local offline registration of ScriptWizards Instrument Kit HTML Custom Elements
 * inspired by https://scriptwizards.org/kit (chassis, satin face, recessed well,
 * dot-matrix VFD screen, indicator LEDs, silkscreen group label, and segmented meter).
 *
 * Works 100% offline with zero network fetches and harmonizes with all 50 Elovibe themes.
 */

class KitChassisElement extends HTMLElement {
  connectedCallback() {
    this.classList.add('sw-chassis');
    if (!this.hasAttribute('data-kit')) {
      this.setAttribute('data-kit', 'chassis');
    }
  }
}

class KitWellElement extends HTMLElement {
  connectedCallback() {
    this.classList.add('sw-well');
    if (!this.hasAttribute('data-kit')) {
      this.setAttribute('data-kit', 'well');
    }
  }
}

class KitVfdElement extends HTMLElement {
  connectedCallback() {
    this.classList.add('sw-vfd');
    if (!this.hasAttribute('data-kit')) {
      this.setAttribute('data-kit', 'vfd');
    }
  }
}

class KitGlabelElement extends HTMLElement {
  connectedCallback() {
    this.classList.add('sw-glabel');
    if (!this.hasAttribute('data-kit')) {
      this.setAttribute('data-kit', 'glabel');
    }
  }
}

class KitLedElement extends HTMLElement {
  static observedAttributes = ['color', 'on'];

  connectedCallback() {
    this.sync();
  }

  attributeChangedCallback() {
    this.sync();
  }

  private sync() {
    const color = this.getAttribute('color') || 'accent';
    const isOn = this.hasAttribute('on') && this.getAttribute('on') !== 'false';
    this.className = `sw-led sw-led-${color}${isOn ? ' is-on' : ''}`;
    this.setAttribute('aria-hidden', 'true');
  }
}

class KitMeterBarElement extends HTMLElement {
  static observedAttributes = ['level', 'peak', 'segments'];

  connectedCallback() {
    this.classList.add('sw-meter-bar');
    this.renderBars();
  }

  attributeChangedCallback() {
    this.renderBars();
  }

  private renderBars() {
    const segCount = Math.max(6, Math.min(24, Number(this.getAttribute('segments')) || 14));
    const level = Math.max(0, Math.min(1, Number(this.getAttribute('level')) || 0));
    const peak = Math.max(0, Math.min(1, Number(this.getAttribute('peak')) || 0));

    if (this.children.length !== segCount) {
      this.textContent = '';
      for (let i = 0; i < segCount; i++) {
        const seg = document.createElement('i');
        seg.className = 'sw-meter-seg';
        this.appendChild(seg);
      }
    }

    const activeCount = Math.round(level * segCount);
    const peakIdx = Math.min(segCount - 1, Math.floor(peak * segCount));

    for (let i = 0; i < segCount; i++) {
      const seg = this.children[i] as HTMLElement;
      const lit = i < activeCount || (peak > 0.05 && i === peakIdx);
      const zone = i >= Math.floor(segCount * 0.78) ? 'red' : i >= Math.floor(segCount * 0.56) ? 'amber' : 'accent';
      seg.dataset.zone = zone;
      seg.dataset.lit = lit ? '1' : '0';
    }
  }
}

let registered = false;

export function registerScriptWizardsKitElements(): void {
  if (registered || typeof window === 'undefined' || !('customElements' in window)) {
    return;
  }
  registered = true;

  const defineSafe = (tag: string, ctor: CustomElementConstructor) => {
    if (!window.customElements.get(tag)) {
      window.customElements.define(tag, ctor);
    }
  };

  defineSafe('kit-chassis', KitChassisElement);
  defineSafe('kit-well', KitWellElement);
  defineSafe('kit-vfd', KitVfdElement);
  defineSafe('kit-glabel', KitGlabelElement);
  defineSafe('kit-led', KitLedElement);
  defineSafe('kit-meter-bar', KitMeterBarElement);
}

// Auto-register in browser environments on module load
registerScriptWizardsKitElements();
