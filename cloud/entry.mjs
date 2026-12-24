export default {
  fetch(request, env) {
    return env.LIBRARY.fetch(request);
  },
};
