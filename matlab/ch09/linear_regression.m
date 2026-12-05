% Fit a line y = a x + b to noisy data by least squares. ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

rng(1);
N = 30;                          % number of points
x = 5*rand(N, 1);
y = 3*x + 2 + 2*randn(N, 1);     % true line plus noise

Phi = [x, ones(N, 1)];
theta = Phi \ y;                 % least squares; same as pinv(Phi)*y
a = theta(1); b = theta(2);
fprintf("least squares: a = %.3f, b = %.3f\n", a, b);
fprintf("sum of squared residuals: %.2f\n", sum((Phi*theta - y).^2));

figure; hold on;
plot(x, y, "o", "Color", c.navy, "MarkerFaceColor", c.navy, "MarkerSize", 5);
plot([0 5], a*[0 5] + b);
xlabel("$x$"); ylabel("$y$");
legend("data", "least-squares line");
