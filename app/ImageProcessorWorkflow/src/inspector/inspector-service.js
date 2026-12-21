var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { ui } from '@joint/plus';

export class InspectorService {
    constructor(element) {
        this.element = element;
        this.renderHelp();
    }
    
    open(node) {
        const opts = Object.assign({ cell: node }, node.getInspectorConfig());
        
        this.element.innerHTML = '';
        const inspector = ui.Inspector.create(this.element, opts);
        
        for (let prop in node.inputProperties) {
            this.disable(prop, node);
        }
        
        // Install live filter for select-box dropdowns within this inspector
        this.installSelectBoxFilter(inspector);

        inspector.on('render', () => {
            for (let prop in node.inputProperties) {
                this.disable(prop, node);
            }
        });
        
        inspector.on('close', () => {
            this.renderHelp();
        });
        
        return inspector;
    }
    
    installSelectBoxFilter(inspector) {
        const onClick = (e) => {
            const selectionEl = e.target && e.target.closest && e.target.closest('.select-box-selection');
            if (selectionEl) {
                // Let the dropdown render first, then inject the filter
                setTimeout(() => this.injectFilterInput(), 0);
            }
        };
        this.element.addEventListener('click', onClick);
        inspector.on('close', () => {
            this.element.removeEventListener('click', onClick);
        });
    }

    injectFilterInput() {
        const dropdowns = document.querySelectorAll('.joint-select-box-options.joint-theme-light');
        dropdowns.forEach((dropdown) => {
            if (dropdown.querySelector('.select-box-filter')) return;

            const filterInput = document.createElement('input');
            filterInput.className = 'select-box-filter';
            filterInput.type = 'text';
            filterInput.placeholder = 'Filter...';
            // Minimal inline styles to blend with existing theme
            filterInput.style.width = 'calc(100% - 16px)';
            filterInput.style.margin = '8px';
            filterInput.style.boxSizing = 'border-box';
            filterInput.style.borderRadius = 'var(--border-radius)';
            filterInput.style.border = '1px solid var(--Gray-6, #D1D5DB)';
            filterInput.style.padding = '6px 8px';
            filterInput.style.background = 'var(--Gray-8-White, #FFF)';

            // Prevent keystrokes from bubbling to JointJS handlers
            filterInput.addEventListener('keydown', (ev) => ev.stopPropagation());

            filterInput.addEventListener('input', () => {
                const query = filterInput.value.toLowerCase();
                const options = dropdown.querySelectorAll('.select-box-option');
                options.forEach((opt) => {
                    const text = (opt.textContent || '').toLowerCase();
                    opt.style.display = text.indexOf(query) !== -1 ? '' : 'none';
                });
            });

            dropdown.insertBefore(filterInput, dropdown.firstChild);
            filterInput.focus();
        });
    }

    close() {
        ui.Inspector.close();
    }
    
    disable(property, node) {
        if (!ui.Inspector.instance)
            return;
        
        const inspectorNode = ui.Inspector.instance.getModel();
        if (inspectorNode === node) {
            const element = this.element.querySelector(`.field[data-field="properties/${property}"]`);
            if (element) {
                const input = element.querySelector('input');
                if (input) {
                    input.setAttribute('disabled', 'true');
                }
            }
        }
    }
    
    enable(property, node) {
        if (!ui.Inspector.instance)
            return;
        
        const inspectorNode = ui.Inspector.instance.getModel();
        if (inspectorNode === node) {
            const element = this.element.querySelector(`.field[data-field="properties/${property}"]`);
            if (element) {
                const input = element.querySelector('input');
                if (input) {
                    input.removeAttribute('disabled');
                }
            }
        }
    }
    
    renderHelp() {
        return __awaiter(this, void 0, void 0, function* () {
            const helpHtml = yield (yield fetch('workflow_assets/inspector/help.html')).text();
            
            if (!ui.Inspector.instance) {
                this.element.innerHTML = helpHtml;
            }
        });
    }
}

