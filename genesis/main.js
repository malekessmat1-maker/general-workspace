{
  document.querySelectorAll(".yr").forEach((el) => (el.textContent = new Date().getFullYear()));
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
}
