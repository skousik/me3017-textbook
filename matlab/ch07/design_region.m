% Turn time-domain specifications into limits on the poles, and test a
% pole location against them. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

Mmax = 0.10;      % largest overshoot (fraction)
tsmax = 2;        % longest settling time (s)
tpmax = 1.5;      % longest peak time (s)

zeta_min = -log(Mmax)/sqrt(pi^2 + log(Mmax)^2);
sigma_min = 4/tsmax;
wd_min = pi/tpmax;
fprintf("zeta >= %.3f, sigma >= %.3f, wd >= %.3f\n", zeta_min, sigma_min, wd_min);

% Test pole at -sigma +/- j wd.
sigma = 2.4; wd = 3.2;
wn = hypot(sigma, wd); zeta = sigma/wn;
ok = zeta >= zeta_min && sigma >= sigma_min && wd >= wd_min;
fprintf("test pole: zeta = %.3f, meets all specifications: %d\n", zeta, ok);

% Shade the allowed region (upper half; the lower half is its mirror image).
x = linspace(-8, -sigma_min, 200);
top = max(min(8, -x*sqrt(1 - zeta_min^2)/zeta_min), wd_min);
figure; hold on;
fill([x fliplr(x)], [top wd_min*ones(size(x))], c.correct, "FaceAlpha", 0.15, "EdgeColor", "none");
fill([x fliplr(x)], [-top -wd_min*ones(size(x))], c.correct, "FaceAlpha", 0.15, "EdgeColor", "none");
plot([-sigma -sigma], [wd -wd], "x", "MarkerSize", 12, "LineWidth", 3);
xline(0); yline(0);
xlim([-8 1]); ylim([-8 8]); xlabel("Re $s$"); ylabel("Im $s$");
