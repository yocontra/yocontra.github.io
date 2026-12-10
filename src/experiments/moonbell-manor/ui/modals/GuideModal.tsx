import { MenuOverlay } from '../../../shared/ui/MenuOverlay.tsx'
import { VICTORIAN_BTN_PRIMARY, VICTORIAN_PANEL, VictorianModalFrame } from '../chrome/Tokens.tsx'
import { HearthBlessIcon, PoltergeistIcon, TeaIcon } from '../icons/GameplayIcons.tsx'
import { CheckIcon, VictorianRule } from '../icons/UiChromeIcons.tsx'
import { DISPLAY_FONT_STYLE } from './SharedCards.tsx'

/** Caretaker how-to-play and ritual guide modal. */
export function InnkeeperGuideModal({
  isMobile,
  onClose,
}: {
  isMobile: boolean
  onClose: () => void
}) {
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <VictorianModalFrame tone="manor">
        <h2
          className="text-[22px] [@media(max-height:450px)]:text-[18px] font-bold text-[#f6da92] leading-tight tracking-[0.06em]"
          style={DISPLAY_FONT_STYLE}
        >
          Caretaker Guide
        </h2>
        <VictorianRule className="[@media(max-height:450px)]:hidden max-w-[200px] -mt-1" />

        <div
          className={`${VICTORIAN_PANEL} divide-y divide-[#c89643]/20 text-[12.5px] sm:text-[13.5px] text-[#e6dcf0]`}
        >
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <TeaIcon type="amber" size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#f6da92] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                2-Slot Tray &amp; Duo Rituals:
              </span>{' '}
              Carry two Spirit Offerings (Soulflame, Ecto, Incense) to complete single &amp;
              two-course Duo orders. Chain serves to ignite{' '}
              <span className="font-semibold text-[#6ee7d8]">Moonbell Fever</span>.
            </div>
          </div>
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <HearthBlessIcon size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#f6da92] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                Multi-Step Hearth Blessings:
              </span>{' '}
              When an order shows the pearlescent{' '}
              <span className="font-semibold text-[#fef3c7]">Starlight Halo</span> seal, conjure the
              offering first, then tap <span className="font-semibold text-[#f6da92]">Bless</span>{' '}
              at the glowing <span className="font-semibold text-[#fef3c7]">Hearth Pedestal</span>{' '}
              before serving for 2× rewards.
            </div>
          </div>
          <div className="p-3 sm:p-3.5 flex items-start gap-3">
            <span className="w-8 h-8 rounded-[9px] bg-[#1b122b] border border-[#c89643]/35 flex items-center justify-center shrink-0 mt-0.5">
              <PoltergeistIcon size={17} className="block" />
            </span>
            <div className="leading-relaxed">
              <span
                className="font-bold text-[#d8b4fe] text-[11.5px] tracking-wide"
                style={DISPLAY_FONT_STYLE}
              >
                Chairs, Ectoplasm &amp; Keepsakes:
              </span>{' '}
              Tap <span className="font-semibold text-[#fef3c7]">Calm</span> on floating chairs,{' '}
              <span className="font-semibold text-[#6ee7d8]">Dash</span> through (or tap{' '}
              <span className="font-semibold text-[#6ee7d8]">Cleanse</span> /{' '}
              <span className="font-semibold text-[#6ee7d8]">Bell</span> near) Ectoplasm puddles for
              bonus points &amp; instant Dash resets, and ring{' '}
              <span className="font-semibold text-[#6ee7d8]">Bell</span> to reveal hidden Keepsakes
              in side alcoves.
            </div>
          </div>
          <div className="px-3 py-2 text-[12px] italic text-[#cbb692] text-center">
            {isMobile
              ? 'Left brass compass stick moves · Right medallions trigger Act, Bell, and Dash.'
              : 'Move: WASD / Arrows · Act: Space / Click · Bell: F · Dash: Shift'}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Close the Caretaker Guide"
          style={DISPLAY_FONT_STYLE}
          className={VICTORIAN_BTN_PRIMARY}
        >
          <CheckIcon size={16} />
          <span className="mb-display-text">Done</span>
        </button>
      </VictorianModalFrame>
    </MenuOverlay>
  )
}
