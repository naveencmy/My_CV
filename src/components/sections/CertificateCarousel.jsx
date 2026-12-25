import { CREDENTIALS } from '../../data/portfolioData';
import GradientCarousel from '../ui/GradientCarousel';

export default function CertificateCarousel() {
  return (
    <div className="mt-16">
      <GradientCarousel
        items={CREDENTIALS}
        maxRotationDegrees={28}
        maxDepthPx={140}
        minScale={0.92}
        cardGap={28}
        frictionFactor={0.9}
        wheelSensitivity={0.65}
        dragSensitivity={1.0}
        gradientIntensity={0.5}
      />
    </div>
  );
}
