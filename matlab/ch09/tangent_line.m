% A function, its tangent line at an operating point, and the interval
% where the tangent line is within a relative error tolerance. ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

f = @(t) sin(t);      % function to linearize
df = @(t) cos(t);     % its derivative
t0 = 0;               % operating point
tol = 0.05;           % relative error tolerance
t = linspace(-pi, pi, 1001);

L = f(t0) + df(t0)*(t - t0);                  % tangent line
ok = abs(f(t) - L) <= tol*abs(f(t));

figure; hold on;
fill([t, fliplr(t)], [f(t), fliplr(L)], c.orange, "FaceAlpha", 0.2, "EdgeColor", "none");
plot(t, f(t), "Color", c.blue);
plot(t, L, "--", "Color", c.orange);
plot(t0, f(t0), "o", "Color", c.orange, "MarkerFaceColor", c.orange);
ylim([-1.6 1.6]);
xlabel("$t$"); ylabel("$f(t)$");
legend("error", "function $f$", "tangent line", "Interpreter", "latex");

% The connected run of points around t0 where the error is within tolerance.
[~, i0] = min(abs(t - t0));
a = i0; b = i0;
while a > 1 && ok(a - 1), a = a - 1; end
while b < numel(t) && ok(b + 1), b = b + 1; end
fprintf("error below %g%% for %.3f <= t <= %.3f\n", 100*tol, t(a), t(b));
