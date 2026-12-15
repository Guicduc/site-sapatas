"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Largura real dos cards do catalogo: 2 colunas no mobile (<= 760px), grid auto-fill de colunas
// >= 340px acima disso (conteudo ate 1500px).
export const PRODUCT_CARD_IMAGE_SIZES = "(max-width: 760px) 50vw, (max-width: 1100px) 50vw, 400px";

function getImageLabel(image) {
  return image?.label || image?.title || "Foto do produto";
}

// Mantenha a foto responsiva até o clique. Sair do slide desmonta o vídeo.
export function InstallationVideo({ image, sizes }) {
  const [requested, setRequested] = useState(false);

  if (!requested) {
    return (
      <>
        <Image className="installation-video" src={image.src} alt={image.alt} fill sizes={sizes} draggable={false} />
        <button className="installation-play" type="button" onClick={() => setRequested(true)}>
          <span aria-hidden="true">▶</span> Ver montagem
        </button>
      </>
    );
  }

  return (
    <video
      className="installation-video"
      controls
      playsInline
      autoPlay
      muted
      poster={image.src}
      src={image.videoSrc}
      aria-label={`Instalação: ${image.alt}`}
    />
  );
}

function getNeighborIndexes(index, length) {
  return [index, (index + 1) % length, (index - 1 + length) % length];
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Carrossel de fotos com arrastar (scroll-snap nativo), setas de 44px e contador visivel.
// Cada foto ocupa um "slide" de largura total; o arrastar e a rolagem horizontal do proprio
// navegador, entao funciona com toque, trackpad e teclado (setas com o carrossel em foco).
export function ProductImageCarousel({
  images,
  label = "Fotos do produto",
  aspectRatio = "1.55 / 1",
  className = "",
  sizes = PRODUCT_CARD_IMAGE_SIZES,
  priority = false
}) {
  const safeImages = useMemo(() => {
    if (!Array.isArray(images)) {
      return [];
    }

    const seen = new Set();

    return images.filter((image) => {
      if (!image?.src || seen.has(image.src)) {
        return false;
      }

      seen.add(image.src);
      return true;
    });
  }, [images]);
  const trackRef = useRef(null);
  const frameRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  // So a primeira foto entra no HTML inicial; as vizinhas sao montadas quando a pessoa toca,
  // aponta, foca ou arrasta o carrossel (evita baixar todas as fotos de todos os cards).
  const [mountedIndexes, setMountedIndexes] = useState(() => new Set([0]));
  const count = safeImages.length;
  const isCarousel = count > 1;
  const activeImage = safeImages[activeIndex] || safeImages[0];

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(count - 1, 0)));
  }, [count]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const mountAround = useCallback(
    (index) => {
      if (count < 2) {
        return;
      }

      const wanted = getNeighborIndexes(index, count);

      setMountedIndexes((current) => {
        if (wanted.every((item) => current.has(item))) {
          return current;
        }

        return new Set([...current, ...wanted]);
      });
    },
    [count]
  );

  const selectImage = useCallback(
    (nextIndex) => {
      const track = trackRef.current;
      const normalizedIndex = (nextIndex + count) % count;

      mountAround(normalizedIndex);
      setActiveIndex(normalizedIndex);

      if (track) {
        track.scrollTo({
          left: normalizedIndex * track.clientWidth,
          behavior: prefersReducedMotion() ? "auto" : "smooth"
        });
      }
    },
    [count, mountAround]
  );

  const handleScroll = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      const track = trackRef.current;

      if (!track || !track.clientWidth) {
        return;
      }

      const index = Math.min(count - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));

      mountAround(index);
      setActiveIndex((current) => (current === index ? current : index));
    });
  }, [count, mountAround]);

  if (!activeImage) {
    return null;
  }

  const warmNeighbors = isCarousel ? () => mountAround(activeIndex) : undefined;

  return (
    <figure
      className={`product-image-carousel${isCarousel ? " is-carousel" : ""}${className ? ` ${className}` : ""}`}
      style={{ "--product-image-carousel-aspect-ratio": aspectRatio }}
      role={isCarousel ? "region" : undefined}
      aria-roledescription={isCarousel ? "carrossel" : undefined}
      aria-label={isCarousel ? label : undefined}
      onPointerEnter={warmNeighbors}
      onTouchStart={warmNeighbors}
      onFocus={warmNeighbors}
    >
      <div className="product-image-carousel__viewport">
        <div
          className="product-image-carousel__track"
          ref={trackRef}
          onScroll={isCarousel ? handleScroll : undefined}
          tabIndex={isCarousel ? 0 : undefined}
          aria-label={isCarousel ? `${label}: arraste para o lado ou use as setas` : undefined}
        >
          {safeImages.map((image, index) => {
            const isActive = index === activeIndex;
            const isLcpCandidate = priority && index === 0;
            const isMounted = isActive || mountedIndexes.has(index);

            return (
              <div
                className="product-image-carousel__slide"
                key={image.src}
                role={isCarousel ? "group" : undefined}
                aria-roledescription={isCarousel ? "foto" : undefined}
                aria-label={isCarousel ? `${index + 1} de ${count}` : undefined}
                aria-hidden={isCarousel && !isActive ? "true" : undefined}
              >
                {isActive && image.videoSrc ? (
                  <InstallationVideo image={image} sizes={sizes} />
                ) : isMounted ? (
                  <Image
                    className="product-image-carousel__photo"
                    src={image.src}
                    alt={image.alt || getImageLabel(image)}
                    fill
                    sizes={sizes}
                    preload={isLcpCandidate}
                    fetchPriority={isLcpCandidate ? "high" : undefined}
                    loading={isLcpCandidate ? undefined : "lazy"}
                    draggable={false}
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        {isCarousel && (
          <>
            <div className="product-image-carousel__controls">
              <button
                className="product-image-carousel__control"
                type="button"
                aria-label="Foto anterior"
                onClick={() => selectImage(activeIndex - 1)}
              >
                <span aria-hidden="true">←</span>
              </button>

              <button
                className="product-image-carousel__control"
                type="button"
                aria-label="Próxima foto"
                onClick={() => selectImage(activeIndex + 1)}
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <span className="product-image-carousel__counter" aria-hidden="true">
              {activeIndex + 1}/{count}
            </span>

            <span className="product-image-carousel__dots" hidden={Boolean(activeImage.videoSrc)} aria-hidden="true">
              {safeImages.map((image, index) => (
                <span key={image.src} className={index === activeIndex ? "is-active" : undefined} />
              ))}
            </span>
          </>
        )}
      </div>

      {isCarousel && (
        <span className="visually-hidden" aria-live="polite">
          Foto {activeIndex + 1} de {count}: {getImageLabel(activeImage)}
        </span>
      )}
    </figure>
  );
}
