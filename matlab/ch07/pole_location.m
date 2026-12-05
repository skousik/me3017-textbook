% Step response of a second-order system with poles at -sigma +/- j wd.
% ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

sigma = 1;    % decay rate, zeta*wn (1/s)
wd = 3;       % damped natural frequency (rad/s)

wn = hypot(sigma, wd);
zeta = sigma/wn;
G = tf(wn^2, [1 2*sigma wn^2]);
fprintf("zeta = %.3f, wn = %.3f rad/s\n", zeta, wn);
disp("poles:"); disp(pole(G));

figure;
subplot(1, 2, 1); pzmap(G); xlim([-6 1]); ylim([-7 7]);
subplot(1, 2, 2); step(G, 8);
