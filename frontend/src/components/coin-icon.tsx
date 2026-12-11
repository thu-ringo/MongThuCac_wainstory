export function CoinIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      className={'gold-coin ' + className}
      src="/gold-coin.webp"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}
