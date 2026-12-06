import Box from '@cloudscape-design/components/box';
import SpaceBetween from '@cloudscape-design/components/space-between';
import type { ApiBannerType, ApiFeaturedMode } from '../services/api';

export interface BannerHeroPreviewProps {
  bannerType: ApiBannerType;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaText: string;
  badgeText: string;
  featuredMode: ApiFeaturedMode;
  featuredLimit: string;
  featuredOfferIds: string;
}

/**
 * Lightweight visual mock of the consumer homepage hero slide.
 * Not pixel-perfect — enough for ops to sanity-check copy/image before activating.
 */
export function BannerHeroPreview(props: BannerHeroPreviewProps) {
  const isFeatured = props.bannerType === 'FEATURED_OFFERS';
  const title = props.title.trim() || (isFeatured ? 'Featured deals' : 'Season of Savings');
  const subtitle =
    props.subtitle.trim() ||
    (isFeatured
      ? `Shows up to ${props.featuredLimit || '5'} offers (${modeLabel(props.featuredMode)})`
      : 'Promotional headline appears here');
  const cta = props.ctaText.trim() || (isFeatured ? 'View offer' : 'Explore deals');
  const badge = props.badgeText.trim() || (isFeatured ? 'TOP DEAL' : 'UP TO 70%');
  const offerCount = props.featuredOfferIds
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  return (
    <SpaceBetween size="xs">
      <Box variant="awsui-key-label">Hero carousel preview</Box>
      <div
        style={{
          borderRadius: 16,
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #8f0a22 0%, #c41230 45%, #e85d04 100%)',
          color: '#fff',
          padding: '20px 22px',
          minHeight: 168,
          display: 'grid',
          gridTemplateColumns: '1.4fr auto',
          gap: 16,
          alignItems: 'center',
        }}
      >
        <div>
          <div
            style={{
              display: 'inline-block',
              fontSize: 10,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              opacity: 0.9,
              border: '1px solid rgba(255,255,255,0.25)',
              borderRadius: 999,
              padding: '4px 10px',
              marginBottom: 10,
            }}
          >
            {isFeatured ? 'FEATURED OFFERS' : 'PROMOTIONAL'}
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15, marginBottom: 6 }}>
            {isFeatured ? 'Sample merchant' : title}
          </div>
          <div style={{ fontSize: 13, opacity: 0.92, maxWidth: 360, lineHeight: 1.4 }}>
            {isFeatured ? title : subtitle}
          </div>
          {isFeatured ? (
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>{subtitle}</div>
          ) : null}
          <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span
              style={{
                background: '#F5C518',
                color: '#1a1a1a',
                fontWeight: 800,
                borderRadius: 999,
                padding: '8px 14px',
                fontSize: 13,
              }}
            >
              {cta} →
            </span>
            {isFeatured && props.featuredMode === 'MANUAL' ? (
              <span style={{ fontSize: 11, opacity: 0.85 }}>
                {offerCount} offer id{offerCount === 1 ? '' : 's'} selected
              </span>
            ) : null}
          </div>
        </div>
        <div style={{ justifySelf: 'end' }}>
          {props.imageUrl && !isFeatured ? (
            <img
              src={props.imageUrl}
              alt=""
              style={{
                width: 96,
                height: 96,
                objectFit: 'cover',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.25)',
              }}
            />
          ) : (
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: '50%',
                background: '#F5C518',
                color: '#1a1a1a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                fontWeight: 900,
                fontSize: 12,
                padding: 8,
                lineHeight: 1.2,
                boxShadow: '0 0 0 4px rgba(255,255,255,0.28)',
              }}
            >
              {badge}
            </div>
          )}
        </div>
      </div>
      <Box color="text-body-secondary" fontSize="body-s">
        Preview approximates the consumer homepage hero. Featured slides resolve live offers at
        public API read time.
      </Box>
    </SpaceBetween>
  );
}

function modeLabel(mode: ApiFeaturedMode): string {
  if (mode === 'MANUAL') return 'manual picks';
  if (mode === 'RECENTLY_PUBLISHED') return 'recently published';
  return 'highest discount';
}
