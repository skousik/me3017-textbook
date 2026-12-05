% A third-order system compared with its dominant second-order pair.
% ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

zeta = 0.4; wn = 2;     % dominant pair
p = 10;                 % third pole at s = -p

G2 = tf(wn^2, [1 2*zeta*wn wn^2]);
G3 = G2 * tf(p, [1 p]);         % unit DC gain
disp("poles of G3:"); disp(pole(G3));

figure; hold on;
step(G2, "--"); step(G3);
legend("second-order approximation", "third-order system");
s2 = stepinfo(G2); s3 = stepinfo(G3);
fprintf("overshoot: %.1f%% (approx) vs %.1f%% (third order)\n", s2.Overshoot, s3.Overshoot);
