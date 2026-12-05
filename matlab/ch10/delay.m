% A time delay reduces the phase margin until the loop goes unstable.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

K = 2; T = 0.1;           % try T = 1 and T = 1.3
L = tf(K, [1 1], "InputDelay", T);
w = logspace(-2, 2, 5000);        % a dense grid avoids aliasing in the wrapped phase

figure; bode(L, w); grid on;      % unwrapped phase
opts = bodeoptions; opts.PhaseWrapping = "on";
figure; bodeplot(L, w, opts); grid on;

[Gm, Pm, Wcg, Wcp] = margin(L);
S = allmargin(L);
% allmargin reports the extra delay the loop tolerates on top of T.
fprintf("PM = %.1f deg at %.3f rad/s, total delay margin = %.3f s\n", Pm, Wcp, T + S.DelayMargin(1));

figure; step(feedback(L, 1), 30); grid on;
