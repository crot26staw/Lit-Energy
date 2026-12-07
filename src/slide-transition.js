const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const rest = { transform: 'none', opacity: 1 };

function currentPose(layer) {
  const { transform, opacity } = getComputedStyle(layer);
  return { transform, opacity };
}

function sidePose(direction, offsetPercent = 43) {
  return {
    transform: `translateX(${direction * offsetPercent}%) rotate(${direction * 12}deg) scale(.45)`,
    opacity: 0,
  };
}

export function createSlideTransition({ getLayer = slide => slide, exitOffsetPercent } = {}) {
  let finish;
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) finish?.();
  });

  return (outgoing, incoming, direction) => {
    const oldLayer = getLayer(outgoing);
    const newLayer = getLayer(incoming);
    // Sample both layers before cleanup so an interrupted switch can reverse in place.
    const oldPose = finish ? currentPose(oldLayer) : rest;
    const newPose = incoming.hidden ? sidePose(direction) : currentPose(newLayer);
    finish?.();
    incoming.hidden = false;
    if (reducedMotion.matches) {
      outgoing.hidden = true;
      return;
    }

    outgoing.inert = true;
    incoming.classList.add('is-arriving');
    const exit = oldLayer.animate([oldPose, sidePose(-direction, exitOffsetPercent)], {
      duration: 500, easing: 'cubic-bezier(.45, 0, .7, 1)', fill: 'both',
    });
    const enter = newLayer.animate([newPose, rest], {
      duration: 680, easing: 'cubic-bezier(.2, .75, .2, 1)', fill: 'both',
    });

    finish = () => {
      enter.onfinish = null;
      outgoing.hidden = true;
      outgoing.inert = false;
      incoming.classList.remove('is-arriving');
      exit.cancel();
      enter.cancel();
      finish = undefined;
    };
    enter.onfinish = finish;
  };
}
